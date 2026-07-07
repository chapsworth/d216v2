import React, { useState, useMemo } from 'react';
import { View, Text, ScrollView, RefreshControl, TouchableOpacity, TextInput, Modal, Alert, Share, Linking } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../api/supabase';
import { useAuth } from '../lib/AuthContext';
import { COLORS, SPACING, RADIUS, ROLE_COLORS } from '../lib/theme';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Icon } from '../components/ui/Icon';
import { HeaderBack, LoadingScreen } from '../components/ui/Common';
import { KeyboardSheet } from '../components/ui/KeyboardSheet';
import { GUEST_LIMITS } from '../lib/membership';
import { format, formatDistanceToNow } from 'date-fns';
import Toast from 'react-native-toast-message';

const TIER_INFO: Record<string, { label: string; color: string }> = {
  online: { label: 'Online', color: COLORS.tierOnline },
  tdh: { label: 'The District House', color: COLORS.tierTDH },
  marquee: { label: 'Marquee', color: COLORS.tierMarquee },
  business: { label: 'Business', color: COLORS.tierBusiness },
};

const ACTIVITY_ICONS: Record<string, { icon: string; color: string }> = {
  checkin: { icon: 'checkmark-circle', color: COLORS.success },
  rsvp: { icon: 'calendar', color: COLORS.blue },
  order: { icon: 'cart', color: COLORS.warning },
  guest: { icon: 'person-add', color: COLORS.tierMarquee },
  comp: { icon: 'ticket', color: COLORS.pink || '#ec4899' },
  subscription: { icon: 'card', color: COLORS.cyan },
  volunteer: { icon: 'star', color: COLORS.warning },
};

const TABS_BASE = ['Activity', 'Events', 'Orders', 'Billing', 'Audit'] as const;

export default function MemberProfileScreen({ navigation, route }: any) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const member = route?.params?.member;
  const TABS = (member?.circle_so_id
    ? (['Activity', 'Events', 'Orders', 'Circle', 'Billing', 'Audit'] as const)
    : TABS_BASE);
  const [activeTab, setActiveTab] = useState<string>('Activity');
  const [messageOpen, setMessageOpen] = useState(false);
  const [messageSubject, setMessageSubject] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [notesDraft, setNotesDraft] = useState<string | null>(null);

  const role = (user?.role || 'member').toLowerCase();
  const isManagerUp = role === 'admin' || role === 'manager';
  const isAdmin = role === 'admin';

  const email = (member?.email || member?.created_by || '').toLowerCase();

  // ── Activity queries ──
  const { data: checkIns = [], refetch: rCi } = useQuery({
    queryKey: ['mp-checkins', email],
    queryFn: async () => { const { data } = await supabase.from('event_check_ins').select('*').eq('user_email', email).order('check_in_time', { ascending: false }).limit(100); return data || []; },
    enabled: !!email,
  });

  const { data: rsvps = [], refetch: rRs } = useQuery({
    queryKey: ['mp-rsvps', email],
    queryFn: async () => { const { data } = await supabase.from('rsvps').select('*').eq('user_email', email).order('created_date', { ascending: false }).limit(100); return data || []; },
    enabled: !!email,
  });

  const { data: orders = [], refetch: rOr } = useQuery({
    queryKey: ['mp-orders', email],
    queryFn: async () => { const { data } = await supabase.from('orders').select('*').eq('user_email', email).order('created_date', { ascending: false }).limit(50); return data || []; },
    enabled: !!email,
  });

  const { data: guestEntries = [], refetch: rGe } = useQuery({
    queryKey: ['mp-guests', email],
    queryFn: async () => { const { data } = await supabase.from('guest_entries').select('*').eq('member_email', email).order('check_in_time', { ascending: false }).limit(100); return data || []; },
    enabled: !!email,
  });

  const { data: comps = [], refetch: rCo } = useQuery({
    queryKey: ['mp-comps', email],
    queryFn: async () => { const { data } = await supabase.from('comps').select('*').eq('email', email).order('created_date', { ascending: false }).limit(50); return data || []; },
    enabled: !!email,
  });

  const { data: subscriptions = [], refetch: rSu } = useQuery({
    queryKey: ['mp-subscriptions', email],
    queryFn: async () => { const { data } = await supabase.from('subscriptions').select('*').eq('user_email', email).order('created_date', { ascending: false }).limit(20); return data || []; },
    enabled: !!email,
  });

  const { data: volunteerHistory = [], refetch: rVo } = useQuery({
    queryKey: ['mp-volunteer', member?.id],
    queryFn: async () => {
      if (!member?.id) return [];
      // Tasks are assigned per-event now (Select Event > Pre-Made Task List),
      // not per-shift — volunteer_shifts is retired. Older rows may still
      // carry a legacy shift join; select it defensively but prefer event_id.
      const { data } = await supabase
        .from('volunteer_assignments')
        .select('*, volunteer_shifts(name, date, role_name)')
        .eq('volunteer_id', member.id)
        .order('created_date', { ascending: false })
        .limit(50);
      return data || [];
    },
    enabled: !!member?.id,
  });

  // Admin audit log (manager+ only). Table may be missing on older envs.
  const { data: auditLog = [], refetch: rAu } = useQuery({
    queryKey: ['mp-audit', email],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('admin_audit_log')
        .select('*')
        .or(`subject_email.eq.${email},actor_email.eq.${email}`)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) return [];
      return data || [];
    },
    enabled: !!email && (role === 'admin' || role === 'manager'),
  });

  // ── Event name lookup ──
  const allEventIds = useMemo(() => [...new Set([
    ...checkIns.map((c: any) => c.event_id),
    ...rsvps.map((r: any) => r.event_id),
    ...guestEntries.map((g: any) => g.event_id),
    ...comps.map((c: any) => c.event_id),
  ].filter(Boolean))], [checkIns, rsvps, guestEntries, comps]);

  const { data: events = [] } = useQuery({
    queryKey: ['mp-events', allEventIds.sort().join(',')],
    queryFn: async () => {
      if (!allEventIds.length) return [];
      const { data } = await supabase.from('events').select('id, title, date, location').in('id', allEventIds);
      return data || [];
    },
    enabled: allEventIds.length > 0,
  });

  const eventMap = useMemo(() => Object.fromEntries(events.map((e: any) => [e.id, e])), [events]);
  const getEventName = (id: string) => (eventMap as any)[id]?.title || id?.substring(0, 8) || 'Unknown';

  const refetchAll = () => { rCi(); rRs(); rOr(); rGe(); rCo(); rSu(); rVo(); rAu(); };

  // ── Admin mutations ──
  const setTierMutation = useMutation({
    mutationFn: async (tier: string) => {
      const { error } = await supabase.from('members').update({ membership_tier: tier }).eq('id', member.id);
      if (error) throw error;
    },
    onSuccess: () => {
      Toast.show({ type: 'success', text1: 'Tier updated', position: 'top' });
      queryClient.invalidateQueries({ queryKey: ['members'] });
      navigation.setParams?.({ member: { ...member, membership_tier: lastTierRef.current } });
    },
    onError: (e: any) => Toast.show({ type: 'error', text1: 'Update failed', text2: e?.message, position: 'top' }),
  });
  const lastTierRef = React.useRef(member?.membership_tier);

  const setRoleMutation = useMutation({
    mutationFn: async (newRole: string) => {
      const { error } = await supabase.rpc('admin_set_user_role', {
        p_email: email,
        p_role: newRole,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      Toast.show({ type: 'success', text1: 'Role updated', position: 'top' });
      queryClient.invalidateQueries({ queryKey: ['members'] });
    },
    onError: (e: any) => Toast.show({ type: 'error', text1: 'Update failed', text2: e?.message, position: 'top' }),
  });

  const saveNotesMutation = useMutation({
    mutationFn: async (notes: string) => {
      const { error } = await supabase.from('members').update({ admin_notes: notes }).eq('id', member.id);
      if (error) throw error;
    },
    onSuccess: () => {
      Toast.show({ type: 'success', text1: 'Notes saved', position: 'top' });
      setNotesDraft(null);
      queryClient.invalidateQueries({ queryKey: ['members'] });
    },
    onError: (e: any) => Toast.show({ type: 'error', text1: 'Save failed', text2: e?.message, position: 'top' }),
  });

  const sendMessageMutation = useMutation({
    mutationFn: async ({ subject, message }: { subject: string; message: string }) => {
      if (!email || email.endsWith('@d216.local')) throw new Error('No real email on file');
      await supabase.from('notifications').insert({
        recipient_email: email,
        type: 'message',
        channel: 'email',
        title: subject,
        message,
        from_email: user?.email,
      });
      const { error } = await supabase.functions.invoke('send-email', {
        body: {
          type: 'direct_message',
          data: {
            recipient_email: email,
            user_name: member?.full_name || email,
            subject,
            message,
            from_name: user?.full_name || 'District 216',
          },
        },
      });
      if (error) throw error;
    },
    onSuccess: () => {
      Toast.show({ type: 'success', text1: 'Message sent', position: 'top' });
      setMessageOpen(false);
      setMessageSubject('');
      setMessageBody('');
    },
    onError: (e: any) => Toast.show({ type: 'error', text1: 'Send failed', text2: e?.message, position: 'top' }),
  });

  // ── Stats ──
  const totalSpent = orders.reduce((s: number, o: any) => s + (o.total || 0), 0);
  const guestLimit = GUEST_LIMITS[member?.membership_tier] || 0;
  const guestsUsed = member?.guests_used_this_year || 0;

  // ── Unified timeline ──
  const timeline = useMemo(() => [
    ...checkIns.map((c: any) => ({
      type: 'checkin', date: c.check_in_time,
      title: 'Checked in', detail: getEventName(c.event_id),
      meta: c.check_in_method ? `via ${c.check_in_method}` : null,
    })),
    ...rsvps.map((r: any) => ({
      type: 'rsvp', date: r.rsvp_date || r.created_date,
      title: `RSVP'd ${r.status || 'going'}`, detail: getEventName(r.event_id),
      meta: r.guest_count ? `+${r.guest_count} guests` : null,
    })),
    ...orders.map((o: any) => ({
      type: 'order', date: o.created_date,
      title: `Order #${o.order_number || '—'}`, detail: `$${(o.total || 0).toFixed(2)}`,
      meta: o.status,
    })),
    ...guestEntries.map((g: any) => ({
      type: 'guest', date: g.check_in_time || g.created_date,
      title: 'Guest check-in', detail: g.guest_name,
      meta: getEventName(g.event_id),
    })),
    ...comps.map((c: any) => ({
      type: 'comp', date: c.check_in_time || c.created_date,
      title: `Comp (${c.role || 'VIP'})`, detail: getEventName(c.event_id),
      meta: c.status,
    })),
    ...subscriptions.map((s: any) => ({
      type: 'subscription', date: s.start_date || s.created_date,
      title: `Subscription: ${s.membership_tier}`, detail: `$${(s.amount || 0).toFixed(2)}/${s.billing_cycle || 'month'}`,
      meta: s.status,
    })),
    ...volunteerHistory.map((v: any) => ({
      type: 'volunteer', date: v.created_date,
      // Tasks are assigned per-event now; fall back to the legacy shift name
      // for any assignments made before the Select Event > Task List flow.
      title: v.role_name || v.volunteer_shifts?.role_name || 'Volunteer Task',
      detail: v.event_id ? getEventName(v.event_id) : (v.volunteer_shifts?.name || v.status || 'Assigned'),
      meta: v.status,
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()), [checkIns, rsvps, orders, guestEntries, comps, subscriptions, volunteerHistory, eventMap]);

  if (!member) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ color: COLORS.textMuted }}>No member selected</Text>
      </View>
    );
  }

  // Copy email to clipboard.
  const handleCopyEmail = async () => {
    if (!email) return;
    try {
      await Clipboard.setStringAsync(email);
      Toast.show({ type: 'success', text1: 'Email copied', position: 'top' });
    } catch {
      Toast.show({ type: 'error', text1: 'Copy failed', position: 'top' });
    }
  };

  // Build a CSV of the unified history and hand off to native Share.
  const handleExportHistory = async () => {
    const escape = (v: any) => {
      const s = v == null ? '' : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const headers = ['date', 'type', 'title', 'detail', 'meta'];
    const rows = timeline.map((t: any) => ({
      date: t.date ? new Date(t.date).toISOString() : '',
      type: t.type,
      title: t.title,
      detail: t.detail,
      meta: t.meta || '',
    }));
    const csv = [headers.join(','), ...rows.map((r: any) => headers.map((h) => escape((r as any)[h])).join(','))].join('\n');
    try {
      await Share.share({
        title: `D216 history — ${member.full_name || email}`,
        message: csv,
      });
    } catch {
      /* user cancelled */
    }
  };

  const tier = TIER_INFO[member.membership_tier];
  const activeSub = subscriptions.find((s: any) => s.status === 'active');
  const initials = (member.full_name || member.name || '?').split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase();

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <ScrollView
        contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refetchAll} tintColor={COLORS.primary} />}
      >
        <HeaderBack title="Member Profile" onBack={() => navigation.goBack()} />

        {/* Profile Header */}
        <Card style={{ padding: SPACING.lg, marginBottom: SPACING.lg }}>
          <View style={{ flexDirection: 'row', gap: SPACING.md }}>
            <View style={{
              width: 64, height: 64, borderRadius: RADIUS.xl,
              backgroundColor: tier?.color ? tier.color + '30' : COLORS.primary + '30',
              borderWidth: 2, borderColor: tier?.color || COLORS.primary,
              alignItems: 'center', justifyContent: 'center',
            }}>
              <Text style={{ color: tier?.color || COLORS.primary, fontWeight: '800', fontSize: 22 }}>
                {initials}
              </Text>
            </View>

            <View style={{ flex: 1 }}>
              <Text style={{ color: COLORS.white, fontWeight: '700', fontSize: 20 }}>
                {member.full_name || member.name || email}
              </Text>

              <View style={{ flexDirection: 'row', gap: SPACING.xs, marginTop: 4, flexWrap: 'wrap' }}>
                {tier && <Badge color={tier.color}>{tier.label}</Badge>}
                {member.role && member.role !== 'member' && (
                  <Badge color={ROLE_COLORS[member.role] || COLORS.warning}>{member.role}</Badge>
                )}
              </View>

              <View style={{ marginTop: SPACING.sm, gap: 2 }}>
                <TouchableOpacity
                  onPress={handleCopyEmail}
                  activeOpacity={0.7}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
                >
                  <Icon name="mail" size={13} color={COLORS.textSecondary} />
                  <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>{email}</Text>
                  <Icon name="copy" size={11} color={COLORS.textMuted} />
                </TouchableOpacity>
                {member.phone && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Icon name="call" size={13} color={COLORS.textSecondary} />
                    <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>{member.phone}</Text>
                  </View>
                )}
                {member.joined_date && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Icon name="calendar" size={13} color={COLORS.textSecondary} />
                    <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>
                      Joined {format(new Date(member.joined_date), 'MMM yyyy')}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          {member.bio ? (
            <Text style={{ color: COLORS.textMuted, fontSize: 13, marginTop: SPACING.md, lineHeight: 18 }}>
              {member.bio}
            </Text>
          ) : null}

          {member.interests?.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: SPACING.sm }}>
              {member.interests.map((tag: string, i: number) => (
                <View key={i} style={{ backgroundColor: COLORS.primary + '20', borderRadius: RADIUS.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
                  <Text style={{ color: COLORS.textSecondary, fontSize: 11 }}>{tag}</Text>
                </View>
              ))}
            </View>
          )}
        </Card>

        {/* Stats Row */}
        <View style={{ flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.lg }}>
          {[
            { label: 'Events', value: checkIns.length, icon: 'checkmark-circle', color: COLORS.success },
            { label: 'RSVPs', value: rsvps.length, icon: 'calendar', color: COLORS.blue },
            { label: 'Spent', value: `$${totalSpent.toFixed(0)}`, icon: 'cart', color: COLORS.warning },
            { label: 'Guests', value: `${guestsUsed}/${guestLimit}`, icon: 'people', color: COLORS.tierMarquee },
          ].map((s, i) => (
            <Card key={i} style={{ flex: 1, padding: SPACING.sm, alignItems: 'center' }}>
              <Icon name={s.icon} size={18} color={s.color} />
              <Text style={{ color: COLORS.white, fontWeight: '700', fontSize: 16, marginTop: 2 }}>{s.value}</Text>
              <Text style={{ color: COLORS.textMuted, fontSize: 10 }}>{s.label}</Text>
            </Card>
          ))}
        </View>

        {/* Active Subscription Banner */}
        {activeSub && (
          <Card style={{
            padding: SPACING.md, marginBottom: SPACING.lg,
            borderColor: COLORS.success + '40', borderWidth: 1,
          }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, flex: 1 }}>
                <Icon name="card" size={18} color={COLORS.textSecondary} />
                <View>
                  <Text style={{ color: COLORS.white, fontWeight: '600', fontSize: 13 }}>
                    Active: {TIER_INFO[activeSub.membership_tier]?.label || activeSub.membership_tier}
                  </Text>
                  <Text style={{ color: COLORS.textMuted, fontSize: 11 }}>
                    ${(activeSub.amount || 0).toFixed(2)}/{activeSub.billing_cycle || 'month'}
                    {activeSub.start_date ? ` · Since ${format(new Date(activeSub.start_date), 'MMM yyyy')}` : ''}
                  </Text>
                </View>
              </View>
              <Badge color={COLORS.success}>Active</Badge>
            </View>
          </Card>
        )}

        {/* Admin tools (manager+) */}
        {isManagerUp && (
          <Card style={{ padding: SPACING.md, marginBottom: SPACING.lg, borderColor: COLORS.primary + '40', borderWidth: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: SPACING.sm }}>
              <Icon name="shield-checkmark" size={14} color={COLORS.primary} />
              <Text style={{ color: COLORS.white, fontWeight: '700', fontSize: 12, letterSpacing: 0.5 }}>ADMIN TOOLS</Text>
            </View>

            {/* Tier */}
            <Text style={{ color: COLORS.textMuted, fontSize: 10, textTransform: 'uppercase', marginBottom: 4 }}>Tier</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: SPACING.md }}>
              {(['online', 'tdh', 'marquee', 'business'] as const).map(t => {
                const active = (member?.membership_tier || '').toLowerCase() === t;
                return (
                  <TouchableOpacity
                    key={t}
                    onPress={() => { lastTierRef.current = t; setTierMutation.mutate(t); }}
                    disabled={setTierMutation.isPending}
                    style={{
                      paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.pill,
                      backgroundColor: active ? COLORS.primary : COLORS.primary + '20',
                    }}
                  >
                    <Text style={{ color: COLORS.white, fontSize: 11, fontWeight: active ? '700' : '500' }}>
                      {TIER_INFO[t]?.label || t}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Role (admin only) */}
            {isAdmin && (
              <>
                <Text style={{ color: COLORS.textMuted, fontSize: 10, textTransform: 'uppercase', marginBottom: 4 }}>Role</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: SPACING.md }}>
                  {(['member', 'volunteer', 'manager', 'admin'] as const).map(r => {
                    const active = (member?.user_role || member?.role || 'member').toLowerCase() === r;
                    return (
                      <TouchableOpacity
                        key={r}
                        onPress={() => {
                          Alert.alert('Change role', `Set ${email} to ${r}?`, [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Confirm', onPress: () => setRoleMutation.mutate(r) },
                          ]);
                        }}
                        disabled={setRoleMutation.isPending}
                        style={{
                          paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.pill,
                          backgroundColor: active ? COLORS.warning : COLORS.warning + '20',
                        }}
                      >
                        <Text style={{ color: COLORS.white, fontSize: 11, fontWeight: active ? '700' : '500' }}>{r}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            {/* Send message */}
            <TouchableOpacity
              onPress={() => setMessageOpen(true)}
              style={{
                backgroundColor: COLORS.primary, padding: SPACING.sm, borderRadius: RADIUS.md,
                flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: SPACING.sm,
              }}
            >
              <Icon name="send" size={14} color={COLORS.white} />
              <Text style={{ color: COLORS.white, fontWeight: '600', fontSize: 13 }}>Send message + email</Text>
            </TouchableOpacity>

            {/* Notes */}
            <Text style={{ color: COLORS.textMuted, fontSize: 10, textTransform: 'uppercase', marginBottom: 4 }}>Internal notes</Text>
            <TextInput
              value={notesDraft ?? member?.admin_notes ?? ''}
              onChangeText={setNotesDraft}
              multiline
              placeholder="Notes visible to staff only"
              placeholderTextColor={COLORS.textMuted}
              style={{
                backgroundColor: COLORS.background, color: COLORS.white,
                borderRadius: RADIUS.md, padding: SPACING.sm, minHeight: 60,
                borderWidth: 1, borderColor: COLORS.border, fontSize: 13,
              }}
            />
            {notesDraft !== null && notesDraft !== (member?.admin_notes || '') && (
              <TouchableOpacity
                onPress={() => saveNotesMutation.mutate(notesDraft)}
                disabled={saveNotesMutation.isPending}
                style={{
                  marginTop: 6, paddingVertical: 6, borderRadius: RADIUS.md,
                  backgroundColor: COLORS.success, alignItems: 'center',
                }}
              >
                <Text style={{ color: COLORS.white, fontWeight: '700', fontSize: 12 }}>
                  {saveNotesMutation.isPending ? 'Saving…' : 'Save notes'}
                </Text>
              </TouchableOpacity>
            )}
          </Card>
        )}

        {/* Tabs */}
        <View style={{ flexDirection: 'row', gap: 6, marginBottom: SPACING.lg }}>
          {TABS.map(tab => (
            <TouchableOpacity
              key={tab}
              onPress={() => setActiveTab(tab)}
              activeOpacity={0.7}
              style={{
                flex: 1, paddingVertical: SPACING.sm, borderRadius: RADIUS.md,
                backgroundColor: activeTab === tab ? COLORS.primary : COLORS.cardBg,
                borderWidth: 1, borderColor: activeTab === tab ? COLORS.primary : COLORS.cardBorder,
                alignItems: 'center',
              }}
            >
              <Text style={{
                color: activeTab === tab ? COLORS.white : COLORS.textMuted,
                fontWeight: '600', fontSize: 12,
              }}>
                {tab}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Tab Content */}
        {activeTab === 'Activity' && (
          timeline.length === 0 ? (
            <Card style={{ padding: SPACING.xxl, alignItems: 'center' }}>
              <Icon name="time" size={36} color={COLORS.textMuted} />
              <Text style={{ color: COLORS.textMuted, marginTop: SPACING.sm }}>No activity yet</Text>
            </Card>
          ) : (
            <>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm }}>
                <Text style={{ color: COLORS.textMuted, fontSize: 11 }}>
                  {timeline.length} event{timeline.length === 1 ? '' : 's'}
                </Text>
                <TouchableOpacity onPress={handleExportHistory} activeOpacity={0.7}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary + '20' }}>
                  <Icon name="share-outline" size={12} color={COLORS.primary} />
                  <Text style={{ color: COLORS.primary, fontSize: 11, fontWeight: '600' }}>Export CSV</Text>
                </TouchableOpacity>
              </View>
              {timeline.map((item, i) => {
              const ai = ACTIVITY_ICONS[item.type] || { icon: 'ellipse', color: COLORS.textMuted };
              return (
                <Card key={i} style={{ padding: SPACING.md, marginBottom: 4, flexDirection: 'row', alignItems: 'center', gap: SPACING.md }}>
                  <View style={{
                    width: 32, height: 32, borderRadius: RADIUS.md,
                    backgroundColor: ai.color + '18', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <Icon name={ai.icon} size={16} color={ai.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={{ color: COLORS.white, fontWeight: '600', fontSize: 13 }}>{item.title}</Text>
                      {item.meta && <Text style={{ color: COLORS.textMuted, fontSize: 10 }}>{item.meta}</Text>}
                    </View>
                    <Text style={{ color: COLORS.textMuted, fontSize: 11 }} numberOfLines={1}>{item.detail}</Text>
                  </View>
                  {item.date && (
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ color: COLORS.textMuted, fontSize: 10 }}>
                        {format(new Date(item.date), 'MMM d')}
                      </Text>
                      <Text style={{ color: COLORS.textMuted, fontSize: 9 }}>
                        {formatDistanceToNow(new Date(item.date), { addSuffix: true })}
                      </Text>
                    </View>
                  )}
                </Card>
              );
            })}
            </>
          )
        )}

        {activeTab === 'Events' && (
          checkIns.length === 0 ? (
            <Card style={{ padding: SPACING.xxl, alignItems: 'center' }}>
              <Icon name="calendar" size={36} color={COLORS.textMuted} />
              <Text style={{ color: COLORS.textMuted, marginTop: SPACING.sm }}>No events attended</Text>
            </Card>
          ) : (
            checkIns.map((ci: any, i: number) => {
              const hadRSVP = rsvps.some((r: any) => r.event_id === ci.event_id);
              const guests = guestEntries.filter((g: any) => g.event_id === ci.event_id);
              return (
                <Card key={i} style={{ padding: SPACING.md, marginBottom: SPACING.sm }}>
                  <Text style={{ color: COLORS.white, fontWeight: '600', fontSize: 14 }}>
                    {getEventName(ci.event_id)}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.md, marginTop: 4 }}>
                    {ci.check_in_time && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Icon name="time" size={12} color={COLORS.textMuted} />
                        <Text style={{ color: COLORS.textMuted, fontSize: 11 }}>
                          {format(new Date(ci.check_in_time), 'MMM d, yyyy h:mm a')}
                        </Text>
                      </View>
                    )}
                    {ci.check_in_method && (
                      <Text style={{ color: COLORS.textSecondary, fontSize: 10 }}>{ci.check_in_method}</Text>
                    )}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                    {hadRSVP && <Badge color={COLORS.blue}>RSVP'd</Badge>}
                    <Badge color={COLORS.success}>Attended</Badge>
                    {guests.length > 0 && <Badge color={COLORS.tierMarquee}>{guests.length} guest{guests.length !== 1 ? 's' : ''}</Badge>}
                  </View>
                </Card>
              );
            })
          )
        )}

        {activeTab === 'Orders' && (
          orders.length === 0 ? (
            <Card style={{ padding: SPACING.xxl, alignItems: 'center' }}>
              <Icon name="cart" size={36} color={COLORS.textMuted} />
              <Text style={{ color: COLORS.textMuted, marginTop: SPACING.sm }}>No orders</Text>
            </Card>
          ) : (
            orders.map((order: any, i: number) => (
              <Card key={i} style={{ padding: SPACING.md, marginBottom: SPACING.sm }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: COLORS.white, fontWeight: '600', fontSize: 14 }}>
                      Order #{order.order_number || '—'}
                    </Text>
                    <Text style={{ color: COLORS.textMuted, fontSize: 11, marginTop: 2 }}>
                      {order.created_date && format(new Date(order.created_date), 'MMM d, yyyy h:mm a')}
                    </Text>
                    {order.items && Array.isArray(order.items) && (
                      <Text style={{ color: COLORS.textMuted, fontSize: 11, marginTop: 4 }} numberOfLines={2}>
                        {order.items.map((it: any) => it.name || it.title).join(', ')}
                      </Text>
                    )}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ color: COLORS.white, fontWeight: '700', fontSize: 16 }}>
                      ${(order.total || 0).toFixed(2)}
                    </Text>
                    <Badge color={order.status === 'completed' ? COLORS.success : order.status === 'refunded' ? COLORS.error : COLORS.warning}>
                      {order.status || 'pending'}
                    </Badge>
                  </View>
                </View>
              </Card>
            ))
          )
        )}

        {activeTab === 'Billing' && (
          subscriptions.length === 0 ? (
            <Card style={{ padding: SPACING.xxl, alignItems: 'center' }}>
              <Icon name="card" size={36} color={COLORS.textMuted} />
              <Text style={{ color: COLORS.textMuted, marginTop: SPACING.sm }}>No subscription history</Text>
            </Card>
          ) : (
            subscriptions.map((sub: any, i: number) => (
              <Card key={i} style={{ padding: SPACING.md, marginBottom: SPACING.sm }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <Text style={{ color: COLORS.white, fontWeight: '600', fontSize: 14 }}>
                      {TIER_INFO[sub.membership_tier]?.label || sub.membership_tier} Membership
                    </Text>
                    <Text style={{ color: COLORS.textMuted, fontSize: 11, marginTop: 2 }}>
                      ${(sub.amount || 0).toFixed(2)}/{sub.billing_cycle || 'month'}
                      {sub.start_date ? ` · Started ${format(new Date(sub.start_date), 'MMM d, yyyy')}` : ''}
                    </Text>
                    {sub.end_date && (
                      <Text style={{ color: COLORS.textMuted, fontSize: 10 }}>
                        {sub.status === 'active' ? 'Renews' : 'Ended'}: {format(new Date(sub.end_date), 'MMM d, yyyy')}
                      </Text>
                    )}
                  </View>
                  <Badge color={
                    sub.status === 'active' ? COLORS.success :
                    sub.status === 'cancelled' ? COLORS.error :
                    COLORS.textMuted
                  }>
                    {sub.status || 'pending'}
                  </Badge>
                </View>
              </Card>
            ))
          )
        )}

        {activeTab === 'Circle' && member?.circle_so_id && (() => {
          const cp = member.circle_profile || {};
          const gs = cp.gamification_stats || {};
          const socials = [
            cp.website && { label: 'Website', url: cp.website },
            cp.twitter && { label: 'Twitter', url: cp.twitter },
            cp.instagram && { label: 'Instagram', url: cp.instagram },
            cp.linkedin && { label: 'LinkedIn', url: cp.linkedin },
            cp.facebook && { label: 'Facebook', url: cp.facebook },
          ].filter(Boolean) as { label: string; url: string }[];
          return (
            <>
              <Card style={{ padding: SPACING.md, marginBottom: SPACING.sm, borderColor: COLORS.cyan + '40', borderWidth: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.sm }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.cyan, marginRight: 6 }} />
                  <Text style={{ color: COLORS.white, fontWeight: '700', fontSize: 14 }}>Circle.so</Text>
                  {cp.active ? (
                    <View style={{ marginLeft: 8, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: COLORS.success + '20', borderRadius: 4 }}>
                      <Text style={{ color: COLORS.success, fontSize: 9, fontWeight: '700' }}>ACTIVE</Text>
                    </View>
                  ) : null}
                  {cp.profile_url ? (
                    <TouchableOpacity onPress={() => Linking.openURL(cp.profile_url)} style={{ marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Text style={{ color: COLORS.cyan, fontSize: 11, fontWeight: '600' }}>View</Text>
                      <Icon name="open-outline" size={12} color={COLORS.cyan} />
                    </TouchableOpacity>
                  ) : null}
                </View>
                {cp.headline ? <Text style={{ color: COLORS.cyan, fontSize: 13, marginBottom: 4 }}>{cp.headline}</Text> : null}
                {cp.location ? <Text style={{ color: COLORS.textSecondary, fontSize: 12 }}>📍 {cp.location}</Text> : null}
                {(cp.profession || cp.company) ? (
                  <Text style={{ color: COLORS.textSecondary, fontSize: 12 }}>
                    {[cp.profession, cp.company].filter(Boolean).join(' · ')}
                  </Text>
                ) : null}
                {cp.birthday ? <Text style={{ color: COLORS.textMuted, fontSize: 11, marginTop: 2 }}>🎂 {cp.birthday}</Text> : null}
                {cp.bio ? (
                  <Text style={{ color: COLORS.textSecondary, fontSize: 12, marginTop: SPACING.sm, lineHeight: 18 }}>
                    {cp.bio}
                  </Text>
                ) : null}
                {socials.length > 0 ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: SPACING.sm }}>
                    {socials.map(s => (
                      <TouchableOpacity
                        key={s.label}
                        onPress={() => Linking.openURL(s.url)}
                        style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, backgroundColor: COLORS.cyan + '15', borderWidth: 1, borderColor: COLORS.cyan + '30' }}
                      >
                        <Text style={{ color: COLORS.cyan, fontSize: 10, fontWeight: '600' }}>{s.label} ↗</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}
              </Card>

              {/* Stat tiles */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginBottom: SPACING.sm }}>
                {[
                  { label: 'Posts', value: cp.posts_count ?? 0, color: COLORS.cyan },
                  { label: 'Comments', value: cp.comments_count ?? 0, color: COLORS.purple || COLORS.cyan },
                  { label: `Level ${gs.current_level || 1}`, value: gs.total_points ?? 0, color: COLORS.warning, sub: 'pts' },
                  { label: 'Last seen', value: cp.last_seen_at ? formatDistanceToNow(new Date(cp.last_seen_at), { addSuffix: true }) : '—', color: COLORS.success, isText: true },
                ].map((tile: any) => (
                  <Card key={tile.label} style={{ flex: 1, minWidth: '45%', padding: SPACING.sm }}>
                    <Text style={{ color: COLORS.textMuted, fontSize: 10, textTransform: 'uppercase', letterSpacing: 1 }}>{tile.label}</Text>
                    <Text style={{ color: tile.color, fontSize: tile.isText ? 13 : 22, fontWeight: '700', marginTop: 2 }} numberOfLines={1}>
                      {tile.value}{tile.sub ? <Text style={{ fontSize: 10, color: COLORS.textMuted }}> {tile.sub}</Text> : null}
                    </Text>
                  </Card>
                ))}
              </View>

              {Array.isArray(cp.tags) && cp.tags.length > 0 ? (
                <Card style={{ padding: SPACING.md, marginBottom: SPACING.sm }}>
                  <Text style={{ color: COLORS.textMuted, fontSize: 10, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 }}>Tags & interests</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {cp.tags.map((t: string, i: number) => (
                      <View key={i} style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: COLORS.cyan + '15', borderWidth: 1, borderColor: COLORS.cyan + '30' }}>
                        <Text style={{ color: COLORS.cyan, fontSize: 11 }}>{t}</Text>
                      </View>
                    ))}
                  </View>
                </Card>
              ) : null}

              {cp.created_at ? (
                <Text style={{ color: COLORS.textMuted, fontSize: 10, textAlign: 'center', marginTop: 4 }}>
                  Joined Circle {format(new Date(cp.created_at), 'MMM d, yyyy')}
                </Text>
              ) : null}
            </>
          );
        })()}

        {activeTab === 'Audit' && (
          !isManagerUp ? (
            <Card style={{ padding: SPACING.xxl, alignItems: 'center' }}>
              <Icon name="lock-closed" size={32} color={COLORS.textMuted} />
              <Text style={{ color: COLORS.textMuted, marginTop: SPACING.sm }}>
                Audit log is staff-only.
              </Text>
            </Card>
          ) : auditLog.length === 0 ? (
            <Card style={{ padding: SPACING.xxl, alignItems: 'center' }}>
              <Icon name="document-text" size={32} color={COLORS.textMuted} />
              <Text style={{ color: COLORS.textMuted, marginTop: SPACING.sm }}>
                No admin actions recorded for this member.
              </Text>
            </Card>
          ) : (
            <>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm }}>
                <Text style={{ color: COLORS.textMuted, fontSize: 11 }}>
                  {auditLog.length} record{auditLog.length === 1 ? '' : 's'}
                </Text>
                <TouchableOpacity onPress={handleExportHistory} activeOpacity={0.7}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: RADIUS.pill, backgroundColor: COLORS.primary + '20' }}>
                  <Icon name="share-outline" size={12} color={COLORS.primary} />
                  <Text style={{ color: COLORS.primary, fontSize: 11, fontWeight: '600' }}>Export history CSV</Text>
                </TouchableOpacity>
              </View>
              {auditLog.map((entry: any) => (
                <Card key={entry.id} style={{ padding: SPACING.md, marginBottom: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: SPACING.sm }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: COLORS.white, fontWeight: '600', fontSize: 13 }}>
                        {(entry.action || 'action').replace(/_/g, ' ')}
                      </Text>
                      <Text style={{ color: COLORS.textMuted, fontSize: 11, marginTop: 2 }} numberOfLines={3}>
                        {entry.actor_email ? `by ${entry.actor_email}` : ''}
                        {entry.subject_email ? `${entry.actor_email ? ' → ' : ''}${entry.subject_email}` : ''}
                      </Text>
                      {entry.metadata && Object.keys(entry.metadata || {}).length > 0 && (
                        <Text style={{ color: COLORS.textMuted, fontSize: 10, marginTop: 4, fontFamily: 'Menlo' }} numberOfLines={3}>
                          {JSON.stringify(entry.metadata)}
                        </Text>
                      )}
                    </View>
                    {entry.created_at && (
                      <Text style={{ color: COLORS.textMuted, fontSize: 10 }}>
                        {format(new Date(entry.created_at), 'MMM d, h:mm a')}
                      </Text>
                    )}
                  </View>
                </Card>
              ))}
            </>
          )
        )}

        {/* Notes */}
        {member.notes ? (
          <Card style={{ padding: SPACING.md, marginTop: SPACING.lg }}>
            <Text style={{ color: COLORS.textSecondary, fontWeight: '700', fontSize: 11, letterSpacing: 1, marginBottom: SPACING.xs }}>
              STAFF NOTES
            </Text>
            <Text style={{ color: COLORS.textMuted, fontSize: 13, lineHeight: 18 }}>{member.notes}</Text>
          </Card>
        ) : null}
      </ScrollView>

      {/* Send Message Modal */}
      <Modal visible={messageOpen} transparent animationType="slide" onRequestClose={() => setMessageOpen(false)}>
        <KeyboardSheet onClose={() => setMessageOpen(false)}>
          <View style={{
            backgroundColor: COLORS.card, padding: SPACING.lg, borderTopLeftRadius: RADIUS.xl, borderTopRightRadius: RADIUS.xl,
          }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md }}>
              <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: '700' }}>
                Message {member?.full_name || email}
              </Text>
              <TouchableOpacity onPress={() => setMessageOpen(false)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                <Icon name="close" size={22} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <TextInput
              value={messageSubject}
              onChangeText={setMessageSubject}
              placeholder="Subject"
              placeholderTextColor={COLORS.textMuted}
              returnKeyType="next"
              style={{
                backgroundColor: COLORS.background, color: COLORS.white,
                padding: SPACING.sm, borderRadius: RADIUS.md, marginBottom: SPACING.sm,
                borderWidth: 1, borderColor: COLORS.border,
              }}
            />
            <TextInput
              value={messageBody}
              onChangeText={setMessageBody}
              placeholder="Message"
              placeholderTextColor={COLORS.textMuted}
              multiline
              style={{
                backgroundColor: COLORS.background, color: COLORS.white,
                padding: SPACING.sm, borderRadius: RADIUS.md, minHeight: 120,
                borderWidth: 1, borderColor: COLORS.border, textAlignVertical: 'top',
              }}
            />
            <Text style={{ color: COLORS.textMuted, fontSize: 11, marginTop: 6 }}>
              Sends in-app notification + email via hello@district216.com.
            </Text>
            <TouchableOpacity
              onPress={() => sendMessageMutation.mutate({ subject: messageSubject.trim(), message: messageBody.trim() })}
              disabled={!messageSubject.trim() || !messageBody.trim() || sendMessageMutation.isPending}
              style={{
                marginTop: SPACING.md, paddingVertical: 12, borderRadius: RADIUS.md,
                backgroundColor: COLORS.primary, alignItems: 'center',
                opacity: !messageSubject.trim() || !messageBody.trim() || sendMessageMutation.isPending ? 0.5 : 1,
              }}
            >
              <Text style={{ color: COLORS.white, fontWeight: '700' }}>
                {sendMessageMutation.isPending ? 'Sending…' : 'Send'}
              </Text>
            </TouchableOpacity>
          </View>
        </KeyboardSheet>
      </Modal>
    </View>
  );
}

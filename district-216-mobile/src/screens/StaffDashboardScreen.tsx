import React, { useState, useMemo } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, RefreshControl,
  ImageBackground, Alert, Modal,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../api/supabase';
import { useAuth } from '../lib/AuthContext';
import { COLORS, SPACING, RADIUS } from '../lib/theme';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { StatsCard, LoadingScreen, SearchBar } from '../components/ui/Common';
import { Icon } from '../components/ui/Icon';
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek, subDays } from 'date-fns';
import { useMailchimpSubscribers } from '../hooks/useMailchimpSubscribers';

// ── Ops grid tiles (non-admin) ──────────────────────────────────────────────
const STAFF_SECTIONS = [
  { title: 'Community Chat',   screen: 'Community',              icon: 'chatbubbles',  color: COLORS.secondary },
  { title: 'Check-In Station', screen: 'StaffCheckIn',           icon: 'check-circle', color: COLORS.green     },
  { title: 'Check-Ins History', screen: 'SignIns',               icon: 'list',         color: COLORS.blue      },
  { title: 'Staff Messages',   screen: 'StaffMessages',          icon: 'chatbox',      color: COLORS.purple    },
  { title: 'QR Scanner',       screen: 'EventScanner',           icon: 'camera',       color: COLORS.blue      },
  { title: 'Venue Management', screen: 'StaffVenues',            icon: 'location',     color: COLORS.green     },
  { title: 'Volunteer Mgmt',   screen: 'StaffVolunteerManagement', icon: 'hand-raised', color: COLORS.purple   },
  { title: 'Sync Settings',    screen: 'StaffSync',              icon: 'sync',         color: COLORS.gray      },
];

// ── Role metadata (admin access control section) ────────────────────────────
const ROLE_META: Record<string, { label: string; color: string; icon: string; desc: string }> = {
  admin:     { label: 'Admin',     color: COLORS.warning, icon: 'shield',    desc: 'Full platform access' },
  manager:   { label: 'Manager',   color: COLORS.blue,    icon: 'briefcase', desc: 'Staff ops, events, members' },
  volunteer: { label: 'Volunteer', color: COLORS.success, icon: 'hand-left', desc: 'Check-in, tonight list' },
  member:    { label: 'Member',    color: COLORS.gray,    icon: 'person',    desc: 'Public access only' },
};
const ALL_ROLES = ['admin', 'manager', 'volunteer', 'member'];

// ── Small circular quick-action button ─────────────────────────────────────
function QuickAction({ icon, color, label, onPress }: { icon: string; color: string; label: string; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7} style={{ alignItems: 'center', flex: 1 }}>
      <View style={{
        width: 40, height: 40, borderRadius: 20,
        backgroundColor: color + '20', borderWidth: 1, borderColor: color + '50',
        alignItems: 'center', justifyContent: 'center', marginBottom: 4,
      }}>
        <Icon name={icon} size={18} color={color} />
      </View>
      <Text style={{ color: COLORS.textMuted, fontSize: 10, textAlign: 'center' }}>{label}</Text>
    </TouchableOpacity>
  );
}

// ════════════════════════════════════════════════════════════════════════════
export default function StaffDashboardScreen({ navigation }: any) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isAdmin = user?.role === 'admin';
  const { count: mailchimpCount } = useMailchimpSubscribers();

  // ── Local state ────────────────────────────────────────────────────────
  const [rolePickerMember, setRolePickerMember] = useState<any>(null);
  const [accessSearch, setAccessSearch] = useState('');

  // ── Events ────────────────────────────────────────────────────────────
  const { data: allEvents = [], isLoading, isRefetching, refetch } = useQuery({
    queryKey: ['all-staff-events'],
    queryFn: async () => {
      const { data, error } = await supabase.from('events').select('*').order('date', { ascending: false }).limit(100);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const { data: tonightEvent } = useQuery({
    queryKey: ['tonight-list'],
    queryFn: async () => {
      const { data: flagged } = await supabase.from('events').select('*').eq('is_tonight_list', true).limit(1);
      if (flagged && flagged.length > 0 && new Date(flagged[0].date) >= startOfDay(new Date())) return flagged[0];
      const { data: all } = await supabase.from('events').select('*').order('date', { ascending: true }).limit(100);
      const upcoming = (all ?? []).filter((e: any) => new Date(e.date) >= startOfDay(new Date()));
      return upcoming.length > 0 ? upcoming[0] : null;
    },
    enabled: !!user,
  });

  // ── Check-In KPI ───────────────────────────────────────────────────────
  const { data: signInsStats = { tonight: 0, week: 0, allTime: 0 } } = useQuery({
    queryKey: ['sign-ins-kpi', tonightEvent?.id],
    queryFn: async () => {
      const sevenDaysAgo = subDays(new Date(), 7).toISOString();
      const [weekRes, allRes] = await Promise.all([
        supabase.from('sign_ins').select('id', { count: 'exact', head: true }).gte('checked_in_at', sevenDaysAgo),
        supabase.from('sign_ins').select('id', { count: 'exact', head: true }),
      ]);
      let tonightCount = 0;
      if (tonightEvent?.id) {
        const { count } = await supabase.from('sign_ins').select('id', { count: 'exact', head: true }).eq('event_id', tonightEvent.id);
        tonightCount = count || 0;
      }
      return { tonight: tonightCount, week: weekRes.count || 0, allTime: allRes.count || 0 };
    },
    enabled: !!user,
    refetchInterval: 30_000,
  });

  const { data: tonightCapacity = { checkedIn: 0, max: null } } = useQuery({
    queryKey: ['tonight-capacity', tonightEvent?.id],
    queryFn: async () => {
      const { count } = await supabase.from('event_check_ins').select('id', { count: 'exact', head: true })
        .eq('event_id', tonightEvent!.id).is('checked_out_at', null);
      const max = (tonightEvent as any).max_capacity || (tonightEvent as any).capacity || null;
      return { checkedIn: count || 0, max };
    },
    enabled: !!tonightEvent?.id,
    refetchInterval: 30_000,
  });

  // ── Admin-only queries ─────────────────────────────────────────────────
  const { data: adminMembers = [] } = useQuery({
    queryKey: ['admin-members'],
    queryFn: async () => {
      const { data, error } = await supabase.from('members').select('*').order('created_date', { ascending: false }).limit(500);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user && isAdmin,
  });

  const { data: usersRolesData = [] } = useQuery({
    queryKey: ['users-roles'],
    queryFn: async () => {
      const { data } = await supabase.from('users').select('email, role');
      return data || [];
    },
    enabled: !!user && isAdmin,
    staleTime: 30_000,
  });

  const userRoleMap = useMemo(
    () => new Map((usersRolesData as any[]).map((u: any) => [(u.email || '').toLowerCase(), u.role])),
    [usersRolesData],
  );
  const roleFor = (m: any): string => {
    const e = (m?.user_email || m?.email || m?.created_by || '').toLowerCase();
    return userRoleMap.get(e) || m?.role || 'member';
  };

  // ── Mutations ──────────────────────────────────────────────────────────
  const roleUpdateMutation = useMutation({
    mutationFn: async ({ member, role }: { member: any; role: string }) => {
      const email = (member?.user_email || member?.email || member?.created_by || '').toLowerCase();
      if (!email) throw new Error('Member has no email on file');
      const { error } = await supabase.rpc('admin_set_user_role', { p_email: email, p_role: role });
      if (error) throw error;
    },
    onSuccess: (_: any, vars: any) => {
      queryClient.invalidateQueries({ queryKey: ['admin-members'] });
      queryClient.invalidateQueries({ queryKey: ['users-roles'] });
      setRolePickerMember(null);
      Alert.alert('Role Updated', `User is now ${vars.role}`);
    },
    onError: (err: any) => Alert.alert('Error', err.message),
  });

  // ── Computed ───────────────────────────────────────────────────────────
  const isStaff = user && ['admin', 'manager', 'volunteer'].includes(user.role);

  const now = new Date();
  const today = startOfDay(now);
  const todayEnd = endOfDay(now);
  const weekStart = startOfWeek(now);
  const weekEnd = endOfWeek(now);

  const todayEvents = allEvents.filter((e: any) => { const d = new Date(e.date); return d >= today && d <= todayEnd; });
  const thisWeekEvents = allEvents.filter((e: any) => { const d = new Date(e.date); return d >= weekStart && d <= weekEnd; });
  const upcomingEvents = allEvents.filter((e: any) => new Date(e.date) >= now)
    .sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const roleCounts = ALL_ROLES.reduce((acc, r) => {
    acc[r] = adminMembers.filter((m: any) => roleFor(m) === r).length;
    return acc;
  }, {} as Record<string, number>);

  const accessMembers = adminMembers.filter((m: any) => {
    if (!accessSearch) return true;
    const q = accessSearch.toLowerCase();
    return (m.full_name || m.name || '').toLowerCase().includes(q) || (m.email || '').toLowerCase().includes(q);
  });

  if (isLoading) return <LoadingScreen message="Loading Dashboard..." />;

  // ════════════════════════════════════════════════════════════════════════
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100 }}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={COLORS.primary} />}
    >
      <Text style={{ color: COLORS.white, fontSize: 28, fontWeight: 'bold', marginBottom: SPACING.xs }}>
        D216 Dashboard
      </Text>
      <Text style={{ color: COLORS.textSecondary, fontSize: 14, marginBottom: SPACING.xl }}>
        {isAdmin ? 'Admin · Full platform access' : 'Operations control center'}
      </Text>

      {/* ── Stats Row ── */}
      <View style={{ flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.xl }}>
        {isAdmin ? (
          <>
            <StatsCard title="Members" value={adminMembers.length} subtitle="total" color={COLORS.primary} onPress={() => navigation.navigate('MainTabs', { screen: 'People' })} />
            <StatsCard title="Subscribers" value={mailchimpCount} subtitle="MailChimp" color={COLORS.warning} />
            <StatsCard title="Events" value={allEvents.length} subtitle="total" color={COLORS.purple} onPress={() => navigation.navigate('MainTabs', { screen: 'Events' })} />
          </>
        ) : (
          <>
            <StatsCard title="Today" value={todayEvents.length} subtitle="events" color={COLORS.primary} onPress={() => navigation.navigate('MainTabs', { screen: 'Events' })} />
            <StatsCard title="This Week" value={thisWeekEvents.length} subtitle="events" color={COLORS.purple} onPress={() => navigation.navigate('MainTabs', { screen: 'Events' })} />
            <StatsCard title="Upcoming" value={upcomingEvents.length} subtitle="total" color={COLORS.blue} onPress={() => navigation.navigate('MainTabs', { screen: 'Events' })} />
          </>
        )}
      </View>

      {/* ── Check-In KPI Widget ── */}
      <TouchableOpacity onPress={() => navigation.navigate('SignIns')} activeOpacity={0.8} style={{ marginBottom: SPACING.xl }}>
        <Card style={{ padding: SPACING.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: SPACING.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.xs }}>
              <Icon name="pulse" size={14} color={COLORS.secondary} />
              <Text style={{ color: COLORS.textMuted, fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8 }}>
                Check-In Activity
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={{ color: COLORS.secondary, fontSize: 11 }}>View all</Text>
              <Icon name="forward" size={11} color={COLORS.secondary} />
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={{ color: COLORS.white, fontSize: 26, fontWeight: 'bold' }}>{signInsStats.tonight}</Text>
              <Text style={{ color: COLORS.textMuted, fontSize: 11, marginTop: 2 }}>Tonight</Text>
            </View>
            <View style={{ width: 1, height: 36, backgroundColor: 'rgba(255,255,255,0.08)' }} />
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={{ color: COLORS.secondary, fontSize: 26, fontWeight: 'bold' }}>{signInsStats.week}</Text>
              <Text style={{ color: COLORS.textMuted, fontSize: 11, marginTop: 2 }}>Last 7 days</Text>
            </View>
            <View style={{ width: 1, height: 36, backgroundColor: 'rgba(255,255,255,0.08)' }} />
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={{ color: COLORS.white, fontSize: 26, fontWeight: 'bold' }}>{signInsStats.allTime}</Text>
              <Text style={{ color: COLORS.textMuted, fontSize: 11, marginTop: 2 }}>All time</Text>
            </View>
          </View>
          {tonightEvent && tonightCapacity.max && tonightCapacity.max > 0 && (() => {
            const pct = Math.min((tonightCapacity.checkedIn / tonightCapacity.max) * 100, 100);
            const barColor = pct >= 95 ? COLORS.error : pct >= 80 ? COLORS.warning : COLORS.success;
            return (
              <View style={{ marginTop: SPACING.md, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)', paddingTop: SPACING.sm }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={{ color: COLORS.textMuted, fontSize: 11 }}>Capacity</Text>
                  <Text style={{ color: barColor, fontSize: 11, fontWeight: '600' }}>{tonightCapacity.checkedIn} / {tonightCapacity.max}</Text>
                </View>
                <View style={{ height: 6, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 3, overflow: 'hidden' }}>
                  <View style={{ width: `${pct}%` as any, height: '100%', backgroundColor: barColor, borderRadius: 3 }} />
                </View>
                <Text style={{ color: barColor, fontSize: 10, marginTop: 4 }}>{Math.round(pct)}% full</Text>
              </View>
            );
          })()}
        </Card>
      </TouchableOpacity>

      {/* ── Tonight's Event ── */}
      {tonightEvent && (
        <TouchableOpacity onPress={() => navigation.navigate('EventDetail', { event: tonightEvent })} style={{ marginBottom: SPACING.xl }}>
          <Card variant="yellow">
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: COLORS.warning, fontSize: 13, fontWeight: '600', marginBottom: SPACING.xs }}>
                  {new Date(tonightEvent.date) >= startOfDay(new Date()) && new Date(tonightEvent.date) <= endOfDay(new Date()) ? "TODAY'S EVENT" : 'NEXT EVENT'}
                </Text>
                <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold' }}>{tonightEvent.title}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: SPACING.sm }}>
                  <Icon name="calendar" size={13} color={COLORS.textSecondary} style={{ marginRight: 4 }} />
                  <Text style={{ color: COLORS.textSecondary, fontSize: 13 }}>
                    {format(new Date(tonightEvent.date), "EEEE, MMM d 'at' h:mm a")}
                  </Text>
                </View>
                {tonightEvent.location && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                    <Icon name="location" size={13} color={COLORS.textMuted} style={{ marginRight: 4 }} />
                    <Text style={{ color: COLORS.textMuted, fontSize: 13 }}>{tonightEvent.location}</Text>
                  </View>
                )}
                <View style={{ flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.md }}>
                  <Badge color={COLORS.warning} textColor="#000">{tonightEvent.event_type?.replace('_', ' ') || 'Event'}</Badge>
                </View>
              </View>
              <Icon name="forward" size={22} color={COLORS.warning} />
            </View>
          </Card>
        </TouchableOpacity>
      )}

      {/* ── Operations Grid ── */}
      <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold', marginBottom: SPACING.md }}>Operations</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md, marginBottom: SPACING.xl }}>
        {STAFF_SECTIONS.map((section) => (
          <TouchableOpacity
            key={section.screen}
            onPress={() => navigation.navigate(section.screen)}
            style={{
              width: '47%', backgroundColor: COLORS.cardBg,
              borderWidth: 1, borderColor: section.color + '50',
              borderRadius: RADIUS.lg, padding: SPACING.lg,
            }}
          >
            <Icon name={section.icon} size={28} color={section.color} style={{ marginBottom: SPACING.sm }} />
            <Text style={{ color: COLORS.white, fontSize: 14, fontWeight: '600' }}>{section.title}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Upcoming Events ── */}
      <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold', marginBottom: SPACING.md }}>Upcoming Events</Text>
      {upcomingEvents.slice(0, 5).map((event: any) => {
        const eventDate = new Date(event.date);
        return (
          <TouchableOpacity key={event.id} onPress={() => navigation.navigate('EventDetail', { event })} activeOpacity={0.8}>
            <Card style={{ marginBottom: SPACING.md }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ width: 56, height: 56, borderRadius: RADIUS.sm, overflow: 'hidden', marginRight: SPACING.md, backgroundColor: COLORS.primary + '20' }}>
                  {event.image_url ? (
                    <ImageBackground source={{ uri: event.image_url }} style={{ width: 56, height: 56, justifyContent: 'flex-end' }} resizeMode="cover">
                      <View style={{ backgroundColor: 'rgba(0,0,0,0.45)', paddingVertical: 1, alignItems: 'center' }}>
                        <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 9, fontWeight: '700' }}>{format(eventDate, 'MMM d')}</Text>
                      </View>
                    </ImageBackground>
                  ) : (
                    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ color: COLORS.primary, fontSize: 15, fontWeight: '800' }}>{format(eventDate, 'd')}</Text>
                      <Text style={{ color: COLORS.textMuted, fontSize: 9, fontWeight: '600', textTransform: 'uppercase' }}>{format(eventDate, 'MMM')}</Text>
                    </View>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: COLORS.white, fontSize: 15, fontWeight: '600' }} numberOfLines={1}>{event.title}</Text>
                  <Text style={{ color: COLORS.textSecondary, fontSize: 12, marginTop: 2 }}>
                    {format(eventDate, "EEE, MMM d 'at' h:mm a")}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', gap: SPACING.xs, alignItems: 'center' }}>
                  <Badge color={event.event_type === 'marquee' ? COLORS.purple : COLORS.primary}>
                    {event.event_type?.replace('_', ' ')}
                  </Badge>
                  {event.is_tonight_list && <Badge color={COLORS.warning}>Active</Badge>}
                  <Icon name="forward" size={14} color={COLORS.textMuted} />
                </View>
              </View>
            </Card>
          </TouchableOpacity>
        );
      })}

      {/* ════ ADMIN-ONLY SECTION ════════════════════════════════════════════ */}
      {isAdmin && (
        <>
          {/* Admin quick tiles */}
          <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold', marginTop: SPACING.xl, marginBottom: SPACING.md }}>
            Admin Controls
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md, marginBottom: SPACING.xl }}>
            {/* People quick link — Analytics lives in the main menu now, and
                Subscription Plans/Subscriptions have been retired (WooCommerce
                is the source of truth for membership purchases). */}
            <TouchableOpacity
              onPress={() => navigation.navigate('MainTabs', { screen: 'People' })}
              style={{
                width: '47%', backgroundColor: COLORS.cardBg,
                borderWidth: 1, borderColor: COLORS.primary + '50',
                borderRadius: RADIUS.lg, padding: SPACING.lg,
              }}
            >
              <Icon name="people" size={28} color={COLORS.primary} style={{ marginBottom: SPACING.sm }} />
              <Text style={{ color: COLORS.white, fontSize: 14, fontWeight: '600' }}>Members</Text>
              <Text style={{ color: COLORS.textMuted, fontSize: 11, marginTop: 2 }}>{adminMembers.length} total</Text>
            </TouchableOpacity>
          </View>

          {/* Access Control */}
          <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold', marginBottom: SPACING.sm }}>
            Access Control
          </Text>
          <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginBottom: SPACING.md }}>
            Manage user roles and platform permissions
          </Text>

          {/* Role breakdown chips */}
          <View style={{ flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md }}>
            {ALL_ROLES.map(r => (
              <TouchableOpacity
                key={r}
                onPress={() => setAccessSearch(r === 'member' ? '' : r)}
                style={{
                  flex: 1, alignItems: 'center',
                  backgroundColor: ROLE_META[r].color + '15',
                  borderWidth: 1, borderColor: ROLE_META[r].color + '40',
                  borderRadius: RADIUS.lg, paddingVertical: SPACING.md,
                }}
              >
                <Icon name={ROLE_META[r].icon} size={18} color={ROLE_META[r].color} />
                <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: 'bold', marginTop: 4 }}>{roleCounts[r]}</Text>
                <Text style={{ color: ROLE_META[r].color, fontSize: 10, fontWeight: '600' }}>{ROLE_META[r].label}s</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Permissions reference */}
          <Card style={{ marginBottom: SPACING.md, padding: SPACING.lg }}>
            <Text style={{ color: COLORS.white, fontSize: 14, fontWeight: '700', marginBottom: SPACING.md }}>Role Permissions</Text>
            {[
              { role: 'admin',     perms: 'Everything — billing, plans, sync, members, events, roles, media' },
              { role: 'manager',   perms: 'Staff dashboard, events, members, venues, volunteers, door sales' },
              { role: 'volunteer', perms: "Check-in station, tonight's list, event checklist, own volunteer data" },
              { role: 'member',    perms: 'Browse events, RSVP, community, shop, profile — public access only' },
            ].map(item => (
              <View key={item.role} style={{ flexDirection: 'row', marginBottom: SPACING.sm }}>
                <View style={{
                  width: 28, height: 28, borderRadius: 14,
                  backgroundColor: ROLE_META[item.role].color + '25',
                  alignItems: 'center', justifyContent: 'center', marginRight: SPACING.sm, marginTop: 2,
                }}>
                  <Icon name={ROLE_META[item.role].icon} size={14} color={ROLE_META[item.role].color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: ROLE_META[item.role].color, fontSize: 12, fontWeight: '700' }}>{ROLE_META[item.role].label}</Text>
                  <Text style={{ color: COLORS.textMuted, fontSize: 11, lineHeight: 16 }}>{item.perms}</Text>
                </View>
              </View>
            ))}
          </Card>

          {/* Member role search */}
          <SearchBar value={accessSearch} onChangeText={setAccessSearch} placeholder="Search members by name, email, or role..." />
          <View style={{ marginTop: SPACING.md }}>
            {accessMembers.slice(0, 15).map((m: any) => {
              const role = roleFor(m);
              const meta = ROLE_META[role] || ROLE_META.member;
              return (
                <Card key={m.id} style={{ marginBottom: SPACING.sm, padding: SPACING.md }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={{
                      width: 36, height: 36, borderRadius: 18,
                      backgroundColor: meta.color + '20', alignItems: 'center', justifyContent: 'center',
                      marginRight: SPACING.md,
                    }}>
                      <Icon name={meta.icon} size={16} color={meta.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: COLORS.white, fontSize: 14, fontWeight: '600' }}>{m.full_name || m.name || 'Unnamed'}</Text>
                      <Text style={{ color: COLORS.textMuted, fontSize: 11 }}>{m.email}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setRolePickerMember(m)}
                      style={{
                        flexDirection: 'row', alignItems: 'center',
                        backgroundColor: meta.color + '20', borderWidth: 1, borderColor: meta.color + '50',
                        borderRadius: RADIUS.pill, paddingHorizontal: SPACING.md, paddingVertical: 6,
                      }}
                    >
                      <Text style={{ color: meta.color, fontSize: 12, fontWeight: '700', marginRight: 4 }}>{meta.label}</Text>
                      <Icon name="chevron-down" size={12} color={meta.color} />
                    </TouchableOpacity>
                  </View>
                </Card>
              );
            })}
            {accessMembers.length > 15 && (
              <TouchableOpacity onPress={() => navigation.navigate('MainTabs', { screen: 'People' })} style={{ alignItems: 'center', paddingVertical: SPACING.md }}>
                <Text style={{ color: COLORS.secondary, fontSize: 13 }}>View all {accessMembers.length} members →</Text>
              </TouchableOpacity>
            )}
          </View>
        </>
      )}

      {/* ── Role Picker Modal (admin only) ── */}
      <Modal visible={!!rolePickerMember} transparent animationType="fade" onRequestClose={() => setRolePickerMember(null)}>
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: SPACING.xl }}
          activeOpacity={1} onPress={() => setRolePickerMember(null)}
        >
          <TouchableOpacity activeOpacity={1}>
            <Card style={{ padding: SPACING.xl, backgroundColor: COLORS.background }}>
              <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: 'bold', marginBottom: 4 }}>Change Role</Text>
              <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginBottom: SPACING.lg }}>
                {rolePickerMember?.full_name || rolePickerMember?.name || rolePickerMember?.email}
              </Text>
              {ALL_ROLES.map(r => {
                const meta = ROLE_META[r];
                const isCurrent = roleFor(rolePickerMember) === r;
                return (
                  <TouchableOpacity
                    key={r}
                    disabled={isCurrent}
                    onPress={() => {
                      Alert.alert(
                        'Confirm Role Change',
                        `Change ${rolePickerMember?.full_name || rolePickerMember?.email} to ${meta.label}?`,
                        [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Confirm', onPress: () => roleUpdateMutation.mutate({ member: rolePickerMember, role: r }) },
                        ],
                      );
                    }}
                    style={{
                      flexDirection: 'row', alignItems: 'center',
                      backgroundColor: isCurrent ? meta.color + '25' : 'rgba(255,255,255,0.04)',
                      borderWidth: 1, borderColor: isCurrent ? meta.color : 'rgba(255,255,255,0.08)',
                      borderRadius: RADIUS.md, padding: SPACING.md, marginBottom: SPACING.sm,
                    }}
                  >
                    <View style={{
                      width: 36, height: 36, borderRadius: 18,
                      backgroundColor: meta.color + '20', alignItems: 'center', justifyContent: 'center',
                      marginRight: SPACING.md,
                    }}>
                      <Icon name={meta.icon} size={18} color={meta.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: COLORS.white, fontSize: 15, fontWeight: '600' }}>{meta.label}</Text>
                      <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>{meta.desc}</Text>
                    </View>
                    {isCurrent && <Badge color={meta.color}>Current</Badge>}
                  </TouchableOpacity>
                );
              })}
              <Button title="Cancel" variant="outline" onPress={() => setRolePickerMember(null)} fullWidth style={{ marginTop: SPACING.sm }} />
            </Card>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </ScrollView>
  );
}

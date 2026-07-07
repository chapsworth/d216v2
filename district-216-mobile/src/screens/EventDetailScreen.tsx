import React, { useState, useMemo, useRef, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image, Linking, RefreshControl, Alert, TextInput, Animated, Vibration, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import Toast from 'react-native-toast-message';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../api/supabase';
import { useAuth } from '../lib/AuthContext';
import { COLORS, SPACING, RADIUS } from '../lib/theme';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { HeaderBack, SearchBar } from '../components/ui/Common';
import { Icon } from '../components/ui/Icon';
import { format } from 'date-fns';
import { EventbriteQR } from '../components/events/EventbriteQR';
import { QRFullscreenModal } from '../components/events/QRFullscreenModal';
import { useAppSetting } from '../hooks/useAppSetting';
import { getEventbriteId, buildRegularUrl, buildDiscountUrl } from '../lib/eventbriteUrls';
import { getRemainingGuests, getRemainingComps } from '../lib/membership';
import feedback from '../lib/feedback';
import { notifyStaff, notifyUsers } from '../lib/notify';
import { htmlToPlainText } from '../utils';
import { PromptModal, PromptConfig } from '../components/ui/PromptModal';

/** Helper — fire success toast + haptic for any check-in action */
const onCheckInSuccess = (name: string) => {
  feedback.success();
  Toast.show({
    type: 'success',
    text1: 'Checked In',
    text2: name ? `${name} is in.` : 'Attendee checked in.',
    position: 'top',
    visibilityTime: 2000,
  });
};

const onCheckInError = (err: any) => {
  feedback.error();
  Toast.show({
    type: 'error',
    text1: 'Check-In Failed',
    text2: err?.message || 'Try again',
    position: 'top',
    visibilityTime: 3500,
  });
};

/** Fire-and-forget check-in confirmation email. Skips synthetic guest+/comp+ addresses. */
const sendCheckInEmail = (params: { email?: string | null; name?: string | null; eventTitle?: string | null }) => {
  const { email, name, eventTitle } = params;
  if (!email || !eventTitle) return;
  if (email.startsWith('guest+') || email.startsWith('comp+')) return; // synthetic
  if (!email.includes('@') || email.endsWith('@d216.local')) return;
  supabase.functions.invoke('send-email', {
    body: {
      type: 'check_in_confirmation',
      data: {
        recipient_email: email,
        user_name: name || email,
        event_title: eventTitle,
        check_in_time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
        app_url: 'https://district216.com',
      },
    },
  }).catch((err: any) => console.warn('Check-in email failed:', err?.message));
};

export default function EventDetailScreen({ navigation, route }: any) {
  const event = route?.params?.event;
  const { user } = useAuth();
  const queryClient = useQueryClient();
  // Cross-platform name prompt (Alert.prompt is iOS-only).
  const [prompt, setPrompt] = useState<PromptConfig | null>(null);

  // Optionally fetch the latest version
  const { data: latestEvent, isRefetching, refetch } = useQuery({
    queryKey: ['event-detail', event?.id],
    queryFn: async () => { const { data, error } = await supabase.from('events').select('*').eq('id', event.id).single(); if (error) throw error; return data; },
    enabled: !!event?.id,
    initialData: event,
  });

  // Check if user already RSVP'd
  const { data: existingRsvp } = useQuery({
    queryKey: ['my-rsvp', event?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase.from('rsvps').select('*').eq('event_id', event.id).eq('user_email', user.email).limit(1);
      if (error) throw error;
      return data?.[0] || null;
    },
    enabled: !!event?.id && !!user,
  });

  // ── Attendee data (staff check-in) ──
  const isStaff = ['admin', 'manager', 'volunteer'].includes(user?.role || '');

  const { data: rsvps = [] } = useQuery({
    queryKey: ['event-rsvps', event?.id],
    queryFn: async () => { const { data, error } = await supabase.from('rsvps').select('*').eq('event_id', event.id); if (error) throw error; return data ?? []; },
    enabled: !!event?.id && isStaff,
  });

  const { data: volunteers = [] } = useQuery({
    queryKey: ['event-volunteers', event?.id],
    queryFn: async () => { const { data, error } = await supabase.from('volunteers').select('*').eq('event_id', event.id); if (error) throw error; return data ?? []; },
    enabled: !!event?.id && isStaff,
  });

  const { data: comps = [] } = useQuery({
    queryKey: ['event-comps', event?.id],
    queryFn: async () => { const { data, error } = await supabase.from('comps').select('*').eq('event_id', event.id); if (error) throw error; return data ?? []; },
    enabled: !!event?.id && isStaff,
  });

  const { data: guestEntries = [] } = useQuery({
    queryKey: ['event-guests', event?.id],
    queryFn: async () => { const { data, error } = await supabase.from('guest_entries').select('*').eq('event_id', event.id); if (error) throw error; return data ?? []; },
    enabled: !!event?.id && isStaff,
  });

  const { data: allMembers = [] } = useQuery({
    queryKey: ['all-members-detail'],
    queryFn: async () => { const { data, error } = await supabase.from('members').select('*'); if (error) throw error; return data ?? []; },
    enabled: !!event?.id && isStaff,
  });

  const { data: eventCheckIns = [] } = useQuery({
    queryKey: ['event-check-ins-detail', event?.id],
    queryFn: async () => { const { data, error } = await supabase.from('event_check_ins').select('*').eq('event_id', event.id).is('checked_out_at', null); if (error) throw error; return data ?? []; },
    enabled: !!event?.id && isStaff,
    staleTime: 10_000,
  });

  // ── Users → role map (so MEMBER rows can show admin/manager/volunteer badges) ──
  const { data: userRolesRows = [] } = useQuery({
    queryKey: ['users-roles'],
    queryFn: async () => {
      const { data, error } = await supabase.from('users').select('email, role');
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!event?.id && isStaff,
    staleTime: 30_000,
  });
  const roleByEmail = useMemo(() => {
    const m: Record<string, string> = {};
    (userRolesRows as any[]).forEach((u) => {
      if (u?.email && u?.role) m[u.email.toLowerCase()] = u.role;
    });
    return m;
  }, [userRolesRows]);

  // ── Check-in mutations ──
  // Manually flag this event as "tonight's event" for Check-In Station / Home.
  // useTonightEvent() also auto-detects any event happening today, so this is
  // only needed to override that (e.g. flag an event early, or pick between
  // two same-day events).
  const setAsNextEventMutation = useMutation({
    mutationFn: async () => {
      const { error: clearErr } = await supabase.from('events').update({ is_tonight_list: false }).eq('is_tonight_list', true);
      if (clearErr) throw clearErr;
      const { error: setErr } = await supabase.from('events').update({ is_tonight_list: true }).eq('id', event.id);
      if (setErr) throw setErr;
    },
    onSuccess: () => {
      Toast.show({ type: 'success', text1: 'Set as next event', position: 'top' });
      queryClient.invalidateQueries({ queryKey: ['tonight-event'] });
      queryClient.invalidateQueries({ queryKey: ['event-detail', event?.id] });
    },
    onError: (err: any) => Toast.show({ type: 'error', text1: 'Failed to set next event', text2: err?.message, position: 'top' }),
  });

  const checkInVolunteerMutation = useMutation({
    mutationFn: async ({ id, name, email }: any) => {
      const now = new Date().toISOString();
      const { error: e1 } = await supabase.from('volunteers').update({ status: 'checked_in', check_in_time: now }).eq('id', id);
      if (e1) throw e1;
      const { error: e2 } = await supabase.from('event_check_ins').insert({ event_id: event.id, user_email: email || '', user_name: name || 'Volunteer', check_in_time: now, check_in_method: 'manual' });
      if (e2) throw e2;
      return { name, email };
    },
    onSuccess: ({ name, email }) => { onCheckInSuccess(name); sendCheckInEmail({ email, name, eventTitle: event?.title }); queryClient.invalidateQueries({ queryKey: ['event-volunteers'] }); queryClient.invalidateQueries({ queryKey: ['event-check-ins-detail'] }); },
    onError: onCheckInError,
  });

  const checkInCompMutation = useMutation({
    mutationFn: async ({ id, name, email }: any) => {
      const now = new Date().toISOString();
      const { error: e1 } = await supabase.from('comps').update({ status: 'checked_in', check_in_time: now }).eq('id', id);
      if (e1) throw e1;
      const { error: e2 } = await supabase.from('event_check_ins').insert({ event_id: event.id, user_email: email || '', user_name: name || 'Comp', check_in_time: now, check_in_method: 'manual' });
      if (e2) throw e2;
      return { name, email };
    },
    onSuccess: ({ name, email }) => { onCheckInSuccess(name); sendCheckInEmail({ email, name, eventTitle: event?.title }); queryClient.invalidateQueries({ queryKey: ['event-comps'] }); queryClient.invalidateQueries({ queryKey: ['event-check-ins-detail'] }); },
    onError: onCheckInError,
  });

  const checkInRSVPMutation = useMutation({
    mutationFn: async (rsvp: any) => {
      const { error } = await supabase.from('event_check_ins').insert({
        event_id: event.id, user_email: rsvp.user_email, user_name: rsvp.user_name,
        check_in_time: new Date().toISOString(), check_in_method: 'manual',
      });
      if (error) throw error;
      return { name: rsvp.user_name, email: rsvp.user_email };
    },
    onSuccess: ({ name, email }) => {
      onCheckInSuccess(name);
      sendCheckInEmail({ email, name, eventTitle: event?.title });
      queryClient.invalidateQueries({ queryKey: ['event-check-ins-detail'] });
      queryClient.invalidateQueries({ queryKey: ['event-rsvps'] });
      notifyStaff({
        title: 'Check-in',
        body: `${name} — ${event?.title || 'event'}`,
        type: 'check_in',
        data: { eventId: event?.id },
      }).catch(() => {});
    },
    onError: onCheckInError,
  });

  const checkInGuestMutation = useMutation({
    mutationFn: async ({ memberEmail, guestName }: any) => {
      const member = allMembers.find((m: any) => m.created_by === memberEmail || m.email === memberEmail);
      if (!member) throw new Error('Member not found');
      const remaining = getRemainingGuests(member);
      if (remaining <= 0) throw new Error('No guest passes remaining');
      // Atomic increment via RPC — same one the web app uses.
      const { error: rpcErr } = await supabase.rpc('increment_guests_used', { p_member_id: member.id });
      if (rpcErr) throw rpcErr;
      const { error: e1 } = await supabase.from('guest_entries').insert({
        event_id: event.id, member_email: memberEmail, member_name: member.full_name || member.name || memberEmail,
        guest_name: guestName, check_in_time: new Date().toISOString(), status: 'checked_in',
      });
      if (e1) {
        // Roll back the counter if the insert failed.
        await supabase.rpc('decrement_guests_used', { p_member_id: member.id });
        throw e1;
      }
      // Mirror to event_check_ins so the row shows up everywhere.
      await supabase.from('event_check_ins').insert({
        event_id: event.id,
        user_email: `guest+${memberEmail}+${Date.now()}@d216.local`,
        user_name: guestName,
        check_in_method: 'manual',
        check_in_time: new Date().toISOString(),
        notes: `Guest of ${member.full_name || member.name || memberEmail}`,
      });
      return { guestName, memberName: member.full_name || member.name || memberEmail };
    },
    onSuccess: ({ guestName, memberName }) => {
      Vibration.vibrate(50);
      Toast.show({ type: 'success', text1: 'Guest Added', text2: `${guestName} · guest of ${memberName}`, position: 'top', visibilityTime: 2200 });
      queryClient.invalidateQueries({ queryKey: ['all-members-detail'] });
      queryClient.invalidateQueries({ queryKey: ['event-check-ins-detail'] });
      queryClient.invalidateQueries({ queryKey: ['event-guests'] });
    },
    onError: onCheckInError,
  });

  // ── Comp pass mutation (mirrors web addCompMutation) ──
  const addCompMutation = useMutation({
    mutationFn: async ({ memberEmail, compName, reason }: any) => {
      const member = allMembers.find((m: any) => m.created_by === memberEmail || m.email === memberEmail);
      if (!member) throw new Error('Member not found');
      const remaining = getRemainingComps(member);
      if (remaining <= 0) throw new Error('No comps remaining');
      const { error: rpcErr } = await supabase.rpc('increment_comps_used', { p_member_id: member.id });
      if (rpcErr) throw rpcErr;
      const memberName = member.full_name || member.name || memberEmail;
      const { error: compErr } = await supabase.from('comps').insert({
        event_id: event.id,
        name: compName,
        email: null,
        status: 'checked_in',
        notes: `Comp of ${memberName} (${member.membership_tier} member)${reason ? ` \u00b7 ${reason}` : ''}`,
        check_in_time: new Date().toISOString(),
      });
      if (compErr) {
        await supabase.rpc('decrement_comps_used', { p_member_id: member.id });
        throw compErr;
      }
      // Mirror to event_check_ins for unified attendance.
      await supabase.from('event_check_ins').insert({
        event_id: event.id,
        user_email: `comp+${memberEmail}+${Date.now()}@d216.local`,
        user_name: compName,
        check_in_method: 'manual',
        check_in_time: new Date().toISOString(),
        notes: `Comp of ${memberName}`,
      });
      return { compName, memberName };
    },
    onSuccess: ({ compName, memberName }) => {
      Vibration.vibrate(50);
      Toast.show({ type: 'success', text1: 'Comp Checked In', text2: `${compName} · comp of ${memberName}`, position: 'top', visibilityTime: 2400 });
      queryClient.invalidateQueries({ queryKey: ['all-members-detail'] });
      queryClient.invalidateQueries({ queryKey: ['event-comps'] });
      queryClient.invalidateQueries({ queryKey: ['event-check-ins-detail'] });
    },
    onError: onCheckInError,
  });

  // ── Undo / un-checkin mutation ──
  const undoCheckInMutation = useMutation({
    mutationFn: async (arg: any) => {
      // arg shape: { type: 'member' | 'comp' | 'guest' | 'volunteer' | 'rsvp', email, memberId?, compId?, volunteerId?, rsvpId? }
      if (arg.type === 'volunteer' && arg.volunteerId) {
        await supabase.from('volunteers').update({ status: 'pending', check_in_time: null }).eq('id', arg.volunteerId);
      } else if (arg.type === 'comp' && arg.compId) {
        await supabase.from('comps').delete().eq('id', arg.compId);
        if (arg.memberId) await supabase.rpc('decrement_comps_used', { p_member_id: arg.memberId });
      } else if (arg.type === 'guest' && arg.guestId) {
        // Look up the sponsor BEFORE deleting so we can restore their counter.
        const { data: g } = await supabase.from('guest_entries').select('member_email').eq('id', arg.guestId).maybeSingle();
        await supabase.from('guest_entries').delete().eq('id', arg.guestId);
        const sponsorEmail = (g?.member_email || '').toLowerCase();
        if (sponsorEmail) {
          const sponsor = (allMembers as any[]).find((m: any) => (m.email || '').toLowerCase() === sponsorEmail || (m.created_by || '').toLowerCase() === sponsorEmail);
          if (sponsor) await supabase.rpc('decrement_guests_used', { p_member_id: sponsor.id });
        }
      } else if (arg.type === 'rsvp' && arg.rsvpId) {
        await supabase.from('rsvps').update({ status: 'going' }).eq('id', arg.rsvpId);
      }
      // Always remove the matching event_check_ins row(s).
      if (arg.email) {
        await supabase.from('event_check_ins')
          .delete()
          .eq('event_id', event.id)
          .eq('user_email', arg.email);
      }
      return arg.name || 'Attendee';
    },
    onSuccess: (name) => {
      feedback.warning();
      Toast.show({ type: 'success', text1: 'Check-in Undone', text2: `${name} marked not in`, position: 'top', visibilityTime: 1800 });
      queryClient.invalidateQueries({ queryKey: ['event-check-ins-detail'] });
      queryClient.invalidateQueries({ queryKey: ['event-volunteers'] });
      queryClient.invalidateQueries({ queryKey: ['event-comps'] });
      queryClient.invalidateQueries({ queryKey: ['event-rsvps'] });
      queryClient.invalidateQueries({ queryKey: ['event-guests'] });
      queryClient.invalidateQueries({ queryKey: ['all-members-detail'] });
    },
    onError: (err: any) => Toast.show({ type: 'error', text1: 'Undo Failed', text2: err.message, position: 'top' }),
  });

  // ── Member management mutations (role/tier/edit) ──
  const updateMemberRoleMutation = useMutation({
    mutationFn: async ({ email, role }: { email: string; role: string }) => {
      // Use SECURITY DEFINER RPC so it updates BOTH `users.role` AND
      // `auth.users.raw_user_meta_data.role` atomically (matches web behavior).
      // Direct `update users` requires admin RLS + leaves auth metadata stale.
      const { error } = await supabase.rpc('admin_set_user_role', { p_email: email, p_role: role });
      if (error) throw error;
      return { email, role };
    },
    onSuccess: ({ email, role }) => {
      feedback.success();
      Toast.show({ type: 'success', text1: 'Role Updated', text2: `Set to ${role}`, position: 'top', visibilityTime: 1800 });
      queryClient.invalidateQueries({ queryKey: ['all-members-detail'] });
      queryClient.invalidateQueries({ queryKey: ['users-roles'] });
      // Tell the affected user (push + in-app + email).
      notifyUsers([email], {
        title: 'Your role was updated',
        body: `You are now: ${role}`,
        type: 'role',
        email: { type: 'role_changed', new_role: role, actor_name: user?.full_name || user?.email },
      }).catch(() => {});
    },
    onError: (err: any) => Toast.show({ type: 'error', text1: 'Role Update Failed', text2: err.message, position: 'top' }),
  });

  const updateMemberTierMutation = useMutation({
    mutationFn: async ({ id, tier }: { id: string; tier: string }) => {
      const { error } = await supabase.from('members').update({ membership_tier: tier }).eq('id', id);
      if (error) throw error;
      return tier;
    },
    onSuccess: (tier) => {
      Toast.show({ type: 'success', text1: 'Tier Updated', text2: `Set to ${tier}`, position: 'top', visibilityTime: 1800 });
      queryClient.invalidateQueries({ queryKey: ['all-members-detail'] });
    },
    onError: (err: any) => Toast.show({ type: 'error', text1: 'Tier Update Failed', text2: err.message, position: 'top' }),
  });

  // ── Attendee search/filter state ──
  const [attendeeSearch, setAttendeeSearch] = useState('');
  const [attendeeFilter, setAttendeeFilter] = useState('all');

  const e = latestEvent || event;

  // RSVP mutation
  const rsvpMutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error('Sign in required');
      const { data, error } = await supabase.from('rsvps').insert({
        event_id: e.id,
        user_email: user.email,
        user_name: user.full_name || user.email,
        status: 'going',
        source: 'app',
        rsvp_date: new Date().toISOString(),
      }).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-rsvp', event?.id] });
      Alert.alert('RSVP Confirmed!', "You're on the list. See you there!");
    },
    onError: (err: any) => Alert.alert('Error', err.message),
  });

  if (!e) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ color: COLORS.textSecondary }}>Event not found</Text>
      </View>
    );
  }

  const isPast = new Date(e.date) < new Date();
  const typeColor = e.event_type === 'marquee' ? COLORS.purple : e.event_type === 'online' ? COLORS.blue : COLORS.primary;
  const hasExternalTickets = !!e.ticket_url;
  const hasPrice = e.ticket_price != null && e.ticket_price > 0;

  // Buy ticket in-app (when no external URL)
  const handleBuyTicket = () => {
    if (!user) { navigation.navigate('MainTabs', { screen: 'Profile' }); return; }
    Alert.alert('Tickets', 'In-app ticket purchases coming soon. Check the event website for tickets.', [
      { text: 'OK' },
    ]);
  };

  return (
    <>
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      contentContainerStyle={{ paddingBottom: 320 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={COLORS.primary} />}
    >
      {/* Hero image */}
      {e.image_url && (
        <Image
          source={{ uri: e.image_url }}
          style={{ width: '100%', height: 220 }}
          resizeMode="cover"
        />
      )}

      <View style={{ padding: SPACING.lg }}>
        <HeaderBack title="" onBack={() => navigation.goBack()} />

        {/* Badges row */}
        <View style={{ flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md, flexWrap: 'wrap' }}>
          <Badge color={typeColor}>{e.event_type?.replace('_', ' ') || 'Event'}</Badge>
          {e.category && <Badge color={COLORS.primaryLight}>{e.category}</Badge>}
          {e.is_members_only && <Badge color={COLORS.purple}>Members Only</Badge>}
          {e.is_featured && <Badge color={COLORS.orange}>Featured</Badge>}
          {e.is_tonight_list && <Badge color={COLORS.success}>Next Event</Badge>}
          {isPast && <Badge color={COLORS.gray}>Past</Badge>}
        </View>

        {/* Title */}
        <Text style={{ color: COLORS.white, fontSize: 24, fontWeight: 'bold', marginBottom: SPACING.md }}>
          {e.title}
        </Text>

        {/* Set As Next Event — the app also auto-detects today's event, this
            lets staff override/pin which one shows in Check-In Station. */}
        {isStaff && !isPast && !e.is_tonight_list && (
          <Button
            title="Set As Next Event"
            variant="outline"
            onPress={() => setAsNextEventMutation.mutate()}
            loading={setAsNextEventMutation.isPending}
            style={{ marginBottom: SPACING.md }}
          />
        )}

        {/* Date & time */}
        <Card style={{ marginBottom: SPACING.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: e.location ? SPACING.md : 0 }}>
            <View style={{
              width: 40, height: 40, borderRadius: RADIUS.md,
              backgroundColor: COLORS.primary + '20', alignItems: 'center', justifyContent: 'center',
              marginRight: SPACING.md,
            }}>
              <Icon name="calendar" size={20} color={COLORS.primary} />
            </View>
            <View>
              <Text style={{ color: COLORS.white, fontSize: 14, fontWeight: '600' }}>
                {format(new Date(e.date), "EEEE, MMMM d, yyyy")}
              </Text>
              <Text style={{ color: COLORS.textSecondary, fontSize: 12 }}>
                {format(new Date(e.date), "h:mm a")}
                {e.end_date ? ` – ${format(new Date(e.end_date), "h:mm a")}` : ''}
              </Text>
            </View>
          </View>
          {e.location && (
            <TouchableOpacity
              onPress={() => {
                const q = e.latitude && e.longitude
                  ? `${e.latitude},${e.longitude}`
                  : encodeURIComponent(`${e.venue ? e.venue + ', ' : ''}${e.location}`);
                Linking.openURL(`https://maps.apple.com/?q=${q}`);
              }}
              activeOpacity={0.7}
              style={{ flexDirection: 'row', alignItems: 'center' }}
            >
              <View style={{
                width: 40, height: 40, borderRadius: RADIUS.md,
                backgroundColor: COLORS.success + '20', alignItems: 'center', justifyContent: 'center',
                marginRight: SPACING.md,
              }}>
                <Icon name="location" size={20} color={COLORS.success} />
              </View>
              <View style={{ flex: 1 }}>
                {e.venue && (
                  <Text style={{ color: COLORS.white, fontSize: 14, fontWeight: '700' }} numberOfLines={1}>{e.venue}</Text>
                )}
                <Text style={{ color: e.venue ? COLORS.textSecondary : COLORS.white, fontSize: e.venue ? 12 : 14, fontWeight: e.venue ? '400' : '600' }} numberOfLines={2}>{e.location}</Text>
                <Text style={{ color: COLORS.primary, fontSize: 11, marginTop: 2 }}>Tap for directions ↗</Text>
              </View>
            </TouchableOpacity>
          )}
        </Card>

        {/* Organizer */}
        {e.organizer && (
          <Card style={{ marginBottom: SPACING.md, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{
              width: 40, height: 40, borderRadius: RADIUS.md,
              backgroundColor: COLORS.primaryLight + '20', alignItems: 'center', justifyContent: 'center',
              marginRight: SPACING.md,
            }}>
              <Icon name="users" size={20} color={COLORS.primaryLight} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: COLORS.textSecondary, fontSize: 11 }}>Organizer</Text>
              <Text style={{ color: COLORS.white, fontSize: 14, fontWeight: '600' }}>{e.organizer}</Text>
            </View>
          </Card>
        )}

        {/* Ticket info */}
        {(e.ticket_price != null || e.capacity) && (
          <View style={{ flexDirection: 'row', gap: SPACING.md, marginBottom: SPACING.md }}>
            {e.ticket_price != null && (
              <Card style={{ flex: 1 }}>
                <Text style={{ color: COLORS.textSecondary, fontSize: 11 }}>Ticket Price</Text>
                <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold' }}>
                  {e.ticket_price === 0 ? 'Free' : `$${e.ticket_price}`}
                </Text>
              </Card>
            )}
            {e.capacity && (
              <Card style={{ flex: 1 }}>
                <Text style={{ color: COLORS.textSecondary, fontSize: 11 }}>Capacity</Text>
                <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold' }}>{e.capacity}</Text>
              </Card>
            )}
          </View>
        )}

        {/* Description */}
        {e.description && (
          <AboutCard description={e.description} />
        )}

        {/* Action buttons */}
        {!isPast && (
          <View style={{ gap: SPACING.sm, marginBottom: SPACING.md }}>
            {hasExternalTickets ? (
              // External ticket link (Eventbrite, Humanitix, etc.)
              <Button
                title="Get Tickets"
                onPress={() => Linking.openURL(e.ticket_url)}
                fullWidth
                size="lg"
              />
            ) : hasPrice ? (
              // In-app purchase
              <Button
                title={`Buy Ticket · $${e.ticket_price}`}
                onPress={handleBuyTicket}
                fullWidth
                size="lg"
              />
            ) : null}

            {/* RSVP button (free events or in addition to tickets) */}
            {!existingRsvp ? (
              <Button
                title={e.ticket_price === 0 || !hasPrice ? "RSVP — I'm Going" : "RSVP (I already have a ticket)"}
                variant={hasExternalTickets || hasPrice ? 'outline' : 'primary'}
                onPress={() => {
                  if (!user) { navigation.navigate('Login'); return; }
                  rsvpMutation.mutate();
                }}
                loading={rsvpMutation.isPending}
                fullWidth
              />
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: SPACING.sm }}>
                <Icon name="check-circle" size={16} color={COLORS.success} style={{ marginRight: 6 }} />
                <Text style={{ color: COLORS.success, fontSize: 13, fontWeight: '600' }}>You're on the list!</Text>
              </View>
            )}
          </View>
        )}

        {/* Integration info */}
        {(e.eventbrite_id || e.eventbrite_event_id || e.humanitix_id || e.humanitix_event_id) && (
          <Card style={{ marginTop: SPACING.md }}>
            <Text style={{ color: COLORS.white, fontSize: 14, fontWeight: '700', marginBottom: SPACING.sm }}>Ticket Platforms</Text>
            {(e.eventbrite_id || e.eventbrite_event_id) && (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm }}>
                <View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Badge color={COLORS.orange}>Eventbrite</Badge>
                    {e.eventbrite_url && (
                      <TouchableOpacity onPress={() => Linking.openURL(e.eventbrite_url)}>
                        <Text style={{ color: COLORS.primary, fontSize: 11 }}>View ↗</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  {e.eventbrite_last_sync && (
                    <Text style={{ color: COLORS.textMuted, fontSize: 10, marginTop: 2 }}>
                      Synced {format(new Date(e.eventbrite_last_sync), "MMM d 'at' h:mm a")}
                    </Text>
                  )}
                </View>
                {isStaff && (
                  <Button title="Sync" size="sm" variant="outline"
                    onPress={() => supabase.functions.invoke('sync-eventbrite', { body: { event_id: e.id } }).then(() => refetch())}
                  />
                )}
              </View>
            )}
            {(e.humanitix_id || e.humanitix_event_id) && (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Badge color={COLORS.cyan}>Humanitix</Badge>
                    {e.humanitix_url && (
                      <TouchableOpacity onPress={() => Linking.openURL(e.humanitix_url)}>
                        <Text style={{ color: COLORS.primary, fontSize: 11 }}>View ↗</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  {e.humanitix_last_sync && (
                    <Text style={{ color: COLORS.textMuted, fontSize: 10, marginTop: 2 }}>
                      Synced {format(new Date(e.humanitix_last_sync), "MMM d 'at' h:mm a")}
                    </Text>
                  )}
                </View>
                {isStaff && (
                  <Button title="Sync" size="sm" variant="outline"
                    onPress={() => supabase.functions.invoke('sync-humanitix', { body: { event_id: e.id } }).then(() => refetch())}
                  />
                )}
              </View>
            )}
          </Card>
        )}

        {/* ── Ticket QR codes (Eventbrite) — visible to everyone ── */}
        <EventbriteDoorQRs event={e} />

        {/* ── Attendee List (staff only) ── */}
        {isStaff && <AttendeeSection
          event={e}
          eventId={e.id}
          volunteers={volunteers}
          comps={comps}
          rsvps={rsvps}
          guestEntries={guestEntries}
          allMembers={allMembers}
          eventCheckIns={eventCheckIns}
          searchQuery={attendeeSearch}
          setSearchQuery={setAttendeeSearch}
          filter={attendeeFilter}
          setFilter={setAttendeeFilter}
          checkInVolunteerMutation={checkInVolunteerMutation}
          checkInCompMutation={checkInCompMutation}
          checkInRSVPMutation={checkInRSVPMutation}
          checkInGuestMutation={checkInGuestMutation}
          addCompMutation={addCompMutation}
          undoCheckInMutation={undoCheckInMutation}
          updateMemberRoleMutation={updateMemberRoleMutation}
          updateMemberTierMutation={updateMemberTierMutation}
          isAdmin={user?.role === 'admin'}
          isManager={user?.role === 'admin' || user?.role === 'manager'}
          currentUserEmail={user?.email}
          roleByEmail={roleByEmail}
          navigation={navigation}
          setPrompt={setPrompt}
        />}
      </View>
    </ScrollView>
    </KeyboardAvoidingView>
    <PromptModal config={prompt} onClose={() => setPrompt(null)} />
    </>
  );
}

/* ═════════════════════════════════════════════════════════════
   EventbriteDoorQRs — moved below; keep one canonical impl.
   ═══════════════════════════════════════════════════════════ */

/* ═════════════════════════════════════════════════════════════
   Attendee Section — unified searchable/filterable people list
   ═══════════════════════════════════════════════════════════ */

const PERSON_FILTERS = [
  { key: 'all', label: 'Everyone' },
  { key: 'member', label: 'Members' },
  { key: 'eventbrite', label: '🎟 Eventbrite' },
  { key: 'humanitix', label: '🎟 Humanitix' },
  { key: 'rsvp', label: 'RSVPs (App)' },
  { key: 'volunteer', label: 'Volunteers' },
  { key: 'guest', label: 'Guests' },
  { key: 'comp', label: 'Comps' },
];

const TYPE_COLORS: Record<string, string> = {
  volunteer: COLORS.roleVolunteer, comp: COLORS.purple, member: COLORS.blue,
  rsvp: COLORS.cyan, eventbrite: COLORS.orange, humanitix: '#00b0b9',
  guest: COLORS.pink || '#ff5fa2',
};
const TYPE_LABELS: Record<string, string> = {
  volunteer: 'VOL', comp: 'COMP', member: 'MBR',
  rsvp: 'RSVP', eventbrite: 'EB', humanitix: 'HX', guest: 'GST',
};

/**
 * About card with collapsible plain-text description.
 * Strips HTML / decodes entities (event descriptions arrive from
 * WordPress / Eventbrite with raw markup) and clamps to 5 lines until
 * the user taps Read more.
 */
function AboutCard({ description }: { description: string }) {
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const text = useMemo(() => htmlToPlainText(description), [description]);
  if (!text) return null;
  return (
    <Card style={{ marginBottom: SPACING.md }}>
      <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: '600', marginBottom: SPACING.sm }}>About</Text>
      <Text
        style={{ color: COLORS.textSecondary, fontSize: 13, lineHeight: 20 }}
        numberOfLines={expanded ? undefined : 5}
        onTextLayout={(ev) => {
          // Native gives us the line count; only show the toggle when the
          // collapsed text actually clips.
          if (!expanded && ev.nativeEvent.lines.length >= 5) {
            setOverflows(true);
          }
        }}
      >
        {text}
      </Text>
      {(overflows || expanded) && (
        <TouchableOpacity
          onPress={() => setExpanded((x) => !x)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={{ marginTop: SPACING.xs, alignSelf: 'flex-start' }}
        >
          <Text style={{ color: COLORS.primary, fontSize: 13, fontWeight: '600' }}>
            {expanded ? 'Show less' : 'Read more'}
          </Text>
        </TouchableOpacity>
      )}
    </Card>
  );
}

function AttendeeSection({
  event, eventId, volunteers, comps, rsvps, guestEntries = [], allMembers, eventCheckIns,
  searchQuery, setSearchQuery, filter, setFilter,
  checkInVolunteerMutation, checkInCompMutation, checkInRSVPMutation, checkInGuestMutation,
  addCompMutation, undoCheckInMutation,
  updateMemberRoleMutation, updateMemberTierMutation, isAdmin, isManager, currentUserEmail, roleByEmail = {}, navigation, setPrompt,
}: any) {
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const checkedInEmails = new Set(eventCheckIns.map((c: any) => (c.user_email || '').toLowerCase()));
  const getMember = (email: string) => allMembers.find((m: any) => (m.created_by || '').toLowerCase() === email.toLowerCase() || (m.email || '').toLowerCase() === email.toLowerCase());

  const people = useMemo(() => {
    const list: any[] = [];
    const seen = new Set<string>();

    volunteers.forEach((v: any) => {
      const key = `vol-${v.id}`;
      if (seen.has(key)) return; seen.add(key);
      list.push({ key, id: v.id, name: v.name, email: v.email, personType: 'volunteer', memberTier: null, guestsRemaining: 0, compsRemaining: 0,
        isCheckedIn: v.status === 'checked_in', checkIn: () => checkInVolunteerMutation.mutate({ id: v.id, name: v.name, email: v.email }),
        undo: () => undoCheckInMutation.mutate({ type: 'volunteer', volunteerId: v.id, email: v.email, name: v.name }) });
    });

    comps.forEach((c: any) => {
      const key = `comp-${c.id}`;
      if (seen.has(key)) return; seen.add(key);
      list.push({ key, id: c.id, name: c.name, email: c.email, personType: 'comp', memberTier: null, guestsRemaining: 0, compsRemaining: 0,
        isCheckedIn: c.status === 'checked_in', checkIn: () => checkInCompMutation.mutate({ id: c.id, name: c.name, email: c.email }),
        // Comp rows often link back to a member via notes — we don't have that mapping here, so just delete the comp row + matching check-in.
        undo: () => undoCheckInMutation.mutate({ type: 'comp', compId: c.id, email: c.email, name: c.name }) });
    });

    guestEntries.forEach((g: any) => {
      const key = `guest-${g.id}`;
      if (seen.has(key)) return; seen.add(key);
      const sponsorEmail = (g.member_email || '').toLowerCase();
      const syntheticEmail = `guest+${g.id}@d216.local`;
      list.push({
        key,
        id: g.id,
        name: g.guest_name || 'Guest',
        email: sponsorEmail ? `Guest of ${g.member_name || sponsorEmail}` : 'Guest',
        personType: 'guest',
        memberTier: null,
        guestsRemaining: 0,
        compsRemaining: 0,
        sponsorEmail,
        sponsorName: g.member_name,
        isCheckedIn: g.status === 'checked_in' || checkedInEmails.has(syntheticEmail),
        // Existing guest_entries created via "+Guest" already insert status='checked_in' + mirror to event_check_ins.
        // This fallback flips a stale 'pending' row to checked_in and mirrors it.
        checkIn: async () => {
          await supabase.from('guest_entries').update({ status: 'checked_in', check_in_time: new Date().toISOString() }).eq('id', g.id);
          await supabase.from('event_check_ins').insert({
            event_id: event.id,
            user_email: syntheticEmail,
            user_name: g.guest_name || 'Guest',
            check_in_method: 'manual',
            check_in_time: new Date().toISOString(),
            notes: `Guest of ${g.member_name || sponsorEmail}`,
          });
        },
        undo: () => undoCheckInMutation.mutate({ type: 'guest', guestId: g.id, email: syntheticEmail, name: g.guest_name }),
      });
    });

    rsvps.forEach((r: any) => {
      const ek = (r.user_email || '').toLowerCase();
      if (seen.has(`rsvp-${ek}`)) return; seen.add(`rsvp-${ek}`);
      const member = getMember(r.user_email);
      // Detect ticket source from stored source field or check_in_code prefix
      const src: string = r.source || (r.check_in_code?.startsWith('EB-') ? 'eventbrite' : r.check_in_code?.startsWith('HX-') ? 'humanitix' : 'app');
      const isTicketed = src === 'eventbrite' || src === 'humanitix';
      const personType = isTicketed ? src : (member?.membership_tier ? 'member' : 'rsvp');
      list.push({ key: `rsvp-${ek}`, id: r.id, name: r.user_name, email: r.user_email,
        personType, memberTier: member?.membership_tier || null,
        ticketSource: src, checkInCode: r.check_in_code || null,
        ticketType: r.ticket_type || null,
        amountPaid: r.amount_paid != null ? Number(r.amount_paid) : null,
        phone: r.phone || null,
        externalId: r.external_id || null,
        barcode: r.barcode || null,
        guestsRemaining: getRemainingGuests(member),
        compsRemaining: getRemainingComps(member),
        memberId: member?.id || null,
        isCheckedIn: checkedInEmails.has(ek), checkIn: () => checkInRSVPMutation.mutate(r),
        undo: () => undoCheckInMutation.mutate({ type: 'rsvp', rsvpId: r.id, email: r.user_email, name: r.user_name }) });
    });

    allMembers.forEach((m: any) => {
      const ek = (m.email || m.created_by || '').toLowerCase();
      if (!ek || seen.has(`rsvp-${ek}`) || seen.has(`member-${ek}`)) return; seen.add(`member-${ek}`);
      list.push({ key: `member-${ek}`, id: m.id, name: m.full_name || m.name || ek, email: ek,
        personType: 'member', memberTier: m.membership_tier || null,
        guestsRemaining: getRemainingGuests(m),
        compsRemaining: getRemainingComps(m),
        memberId: m.id,
        isCheckedIn: checkedInEmails.has(ek),
        checkIn: () => checkInRSVPMutation.mutate({ user_email: ek, user_name: m.full_name || m.name || ek }),
        undo: () => undoCheckInMutation.mutate({ type: 'member', email: ek, name: m.full_name || m.name || ek }) });
    });

    return list;
  }, [volunteers, comps, guestEntries, rsvps, allMembers, eventCheckIns]);

  const filtered = useMemo(() => {
    let list = people;
    if (filter === 'eventbrite') list = list.filter(p => p.ticketSource === 'eventbrite');
    else if (filter === 'humanitix') list = list.filter(p => p.ticketSource === 'humanitix');
    else if (filter !== 'all') list = list.filter(p => p.personType === filter);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(p => (p.name || '').toLowerCase().includes(q) || (p.email || '').toLowerCase().includes(q));
    }
    return list.sort((a, b) => {
      if (a.isCheckedIn !== b.isCheckedIn) return a.isCheckedIn ? 1 : -1;
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [people, filter, searchQuery]);

  const checkedInCount = people.filter(p => p.isCheckedIn).length;

  return (
    <View style={{ marginTop: SPACING.lg }}>
      {/* Header */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm }}>
        <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: 'bold' }}>Attendees</Text>
        <View style={{ backgroundColor: COLORS.success + '20', borderRadius: RADIUS.pill, paddingHorizontal: 10, paddingVertical: 3 }}>
          <Text style={{ color: COLORS.success, fontSize: 12, fontWeight: '700' }}>{checkedInCount}/{people.length} in</Text>
        </View>
      </View>

      {/* Scan tickets CTA — primary action for the night-of */}
      <TouchableOpacity
        onPress={() => navigation.navigate('EventScanner', { event: { id: eventId, title: 'This Event' } })}
        activeOpacity={0.85}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          backgroundColor: COLORS.primary,
          borderRadius: RADIUS.md,
          paddingVertical: 14,
          marginBottom: SPACING.sm,
          shadowColor: COLORS.primary,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.4,
          shadowRadius: 8,
        }}
      >
        <Icon name="qr" size={18} color={COLORS.white} />
        <Text style={{ color: COLORS.white, fontSize: 15, fontWeight: '800' }}>Scan Tickets</Text>
      </TouchableOpacity>

      {/* Search */}
      <SearchBar value={searchQuery} onChangeText={setSearchQuery} placeholder="Search attendees..." />

      {/* Filter chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: SPACING.sm, marginBottom: SPACING.sm }}>
        {PERSON_FILTERS.map(f => (
          <TouchableOpacity key={f.key} onPress={() => setFilter(f.key)}
            style={{
              backgroundColor: filter === f.key ? COLORS.primary : COLORS.cardBg,
              borderRadius: RADIUS.pill, paddingHorizontal: 12, paddingVertical: 6,
              marginRight: SPACING.xs, borderWidth: 1,
              borderColor: filter === f.key ? COLORS.primary : COLORS.cardBorder,
            }} activeOpacity={0.7}>
            <Text style={{ color: filter === f.key ? COLORS.white : COLORS.textSecondary, fontSize: 11, fontWeight: '600' }}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Summary */}
      <Text style={{ color: COLORS.textMuted, fontSize: 11, marginBottom: SPACING.sm }}>
        {filtered.length} {filtered.length === 1 ? 'person' : 'people'}
        {searchQuery ? ` matching "${searchQuery}"` : ''}
      </Text>

      {/* People list */}
      {filtered.map(item => (
        <AttendeeRow
          key={item.key}
          item={item}
          event={event}
          isExpanded={expandedKey === item.key}
          onToggleExpand={() => setExpandedKey(expandedKey === item.key ? null : item.key)}
          checkInGuestMutation={checkInGuestMutation}
          addCompMutation={addCompMutation}
          undoCheckInMutation={undoCheckInMutation}
          updateMemberRoleMutation={updateMemberRoleMutation}
          updateMemberTierMutation={updateMemberTierMutation}
          allMembers={allMembers}
          isAdmin={isAdmin}
          isManager={isManager}
          currentUserEmail={currentUserEmail}
          userRole={roleByEmail[(item.email || '').toLowerCase()] || null}
          navigation={navigation}
          setPrompt={setPrompt}
        />
      ))}

      {filtered.length === 0 && (
        <View style={{ alignItems: 'center', paddingVertical: SPACING.lg }}>
          <Icon name="search" size={28} color={COLORS.textMuted} style={{ marginBottom: SPACING.xs }} />
          <Text style={{ color: COLORS.textMuted, fontSize: 13 }}>No attendees found</Text>
        </View>
      )}
    </View>
  );
}

/* ═════════════════════════════════════════════════════════════
   AttendeeRow — animated row with check-in + management drawer
   ═══════════════════════════════════════════════════════════ */

const ROLES = ['member', 'volunteer', 'manager', 'admin'];
const TIERS = ['online', 'tdh', 'marquee', 'business'];

const TIER_COLOR_MAP: Record<string, string> = {
  online: COLORS.tierOnline,
  tdh: COLORS.tierTDH,
  marquee: COLORS.tierMarquee,
  business: COLORS.tierBusiness,
};
// Volunteers (light blue) / Managers (dark blue) / Admins (orange) — shared with People and Check-In Station.
const ROLE_COLOR_MAP: Record<string, string> = {
  admin: COLORS.roleAdmin,
  manager: COLORS.roleManager,
  volunteer: COLORS.roleVolunteer,
  member: COLORS.textSecondary,
};

function AttendeeRow({
  item,
  event,
  isExpanded,
  onToggleExpand,
  checkInGuestMutation,
  addCompMutation,
  undoCheckInMutation,
  updateMemberRoleMutation,
  updateMemberTierMutation,
  allMembers,
  isAdmin,
  isManager,
  currentUserEmail,
  userRole,
  navigation,
  setPrompt,
}: any) {
  const wasCheckedIn = useRef(item.isCheckedIn);
  const flashAnim = useRef(new Animated.Value(0)).current;

  // Flash animation when newly checked in
  useEffect(() => {
    if (item.isCheckedIn && !wasCheckedIn.current) {
      Animated.sequence([
        Animated.timing(flashAnim, { toValue: 1, duration: 250, useNativeDriver: false }),
        Animated.timing(flashAnim, { toValue: 0, duration: 700, useNativeDriver: false }),
      ]).start();
    }
    wasCheckedIn.current = item.isCheckedIn;
  }, [item.isCheckedIn]);

  const flashBg = flashAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [
      item.isCheckedIn ? COLORS.cardBg + '60' : COLORS.cardBg,
      COLORS.success + '50',
    ],
  });

  const member = useMemo(
    () => allMembers.find((m: any) => (m.created_by || '').toLowerCase() === item.email.toLowerCase() || (m.email || '').toLowerCase() === item.email.toLowerCase()),
    [allMembers, item.email],
  );

  // Members may need the 50%-discount Eventbrite QR before they've bought a ticket.
  // Falls back to D216GUESTS50 promo code if no setting is configured, so every event has a QR.
  const ebId = getEventbriteId(event);
  const { data: discountCode } = useAppSetting('eventbrite_online_discount_code');
  const effectiveDiscount = discountCode || 'D216GUESTS50';
  const discountUrl = ebId ? buildDiscountUrl(ebId, effectiveDiscount) : null;
  const [showDiscountQR, setShowDiscountQR] = useState(false);

  // Show the ticket QR for members who don't already have a ticket / RSVP / check-in.
  const needsTicket = !item.isCheckedIn && !item.ticketSource;

  return (
    <Animated.View style={{
      backgroundColor: flashBg,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: item.isCheckedIn ? COLORS.success + '30' : COLORS.cardBorder,
      marginBottom: 4,
      overflow: 'hidden',
    }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: SPACING.sm }}>
        {/* Type badge */}
        <View style={{
          width: 34, height: 34, borderRadius: 17,
          backgroundColor: (TYPE_COLORS[item.personType] || COLORS.gray) + '25',
          alignItems: 'center', justifyContent: 'center', marginRight: SPACING.sm,
        }}>
          <Text style={{ color: TYPE_COLORS[item.personType] || COLORS.gray, fontSize: 9, fontWeight: '800' }}>
            {TYPE_LABELS[item.personType] || '?'}
          </Text>
        </View>

        {/* Name & info */}
        <TouchableOpacity onPress={onToggleExpand} style={{ flex: 1 }} activeOpacity={0.7}>
          <Text style={{
            color: item.isCheckedIn ? COLORS.textSecondary : COLORS.white,
            fontWeight: '600', fontSize: 13,
            textDecorationLine: item.isCheckedIn ? 'line-through' : 'none',
          }}>{item.name}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1, flexWrap: 'wrap' }}>
            <Text style={{ color: COLORS.textMuted, fontSize: 10 }} numberOfLines={1}>{item.email}</Text>
            {item.memberTier && (() => {
              const tc = TIER_COLOR_MAP[String(item.memberTier).toLowerCase()] || COLORS.primary;
              return (
                <View style={{ backgroundColor: tc + '25', borderRadius: 3, paddingHorizontal: 5, paddingVertical: 1, borderWidth: 1, borderColor: tc + '60' }}>
                  <Text style={{ color: tc, fontSize: 9, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 }}>{item.memberTier}</Text>
                </View>
              );
            })()}
            {userRole && userRole !== 'member' && (() => {
              const rc = ROLE_COLOR_MAP[userRole] || COLORS.textSecondary;
              return (
                <View style={{ backgroundColor: rc + '25', borderRadius: 3, paddingHorizontal: 5, paddingVertical: 1, borderWidth: 1, borderColor: rc + '60' }}>
                  <Text style={{ color: rc, fontSize: 9, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 }}>{userRole}</Text>
                </View>
              );
            })()}
            {item.ticketSource === 'eventbrite' && (
              <View style={{ backgroundColor: COLORS.orange + '25', borderRadius: 3, paddingHorizontal: 4, paddingVertical: 1 }}>
                <Text style={{ color: COLORS.orange, fontSize: 8, fontWeight: '700' }}>Eventbrite</Text>
              </View>
            )}
            {item.ticketSource === 'humanitix' && (
              <View style={{ backgroundColor: '#00b0b920', borderRadius: 3, paddingHorizontal: 4, paddingVertical: 1 }}>
                <Text style={{ color: '#00b0b9', fontSize: 8, fontWeight: '700' }}>Humanitix</Text>
              </View>
            )}
            {item.amountPaid != null && item.amountPaid > 0 && (
              <View style={{ backgroundColor: COLORS.success + '20', borderRadius: 3, paddingHorizontal: 4, paddingVertical: 1 }}>
                <Text style={{ color: COLORS.success, fontSize: 8, fontWeight: '700' }}>${item.amountPaid.toFixed(2)}</Text>
              </View>
            )}
          </View>
          {item.ticketType && (
            <Text style={{ color: COLORS.textMuted, fontSize: 9, marginTop: 1 }} numberOfLines={1}>{item.ticketType}</Text>
          )}
        </TouchableOpacity>

        {/* Action buttons */}
        <View style={{ alignItems: 'flex-end', gap: 3 }}>
          {/* Show ticket QR — visible whenever member has no ticket yet */}
          {needsTicket && discountUrl && (
            <TouchableOpacity
              onPress={() => setShowDiscountQR(true)}
              style={{ backgroundColor: COLORS.success + '20', borderRadius: RADIUS.sm, paddingHorizontal: 6, paddingVertical: 3, flexDirection: 'row', alignItems: 'center', gap: 2 }}
              activeOpacity={0.7}
            >
              <Icon name="ticket" size={10} color={COLORS.success} />
              <Text style={{ color: COLORS.success, fontWeight: '700', fontSize: 9 }}>Ticket QR</Text>
            </TouchableOpacity>
          )}

          {/* Unified "+" picker for Add Guest / Add Comp (matches web pattern) */}
          {!item.isCheckedIn && (item.guestsRemaining > 0 || item.compsRemaining > 0 || isManager) && (
            <TouchableOpacity
              onPress={() => {
                const opts: any[] = [];
                if (item.guestsRemaining > 0) {
                  opts.push({
                    text: `Add Guest (${item.guestsRemaining} left)`,
                    onPress: () => setPrompt?.({
                      title: 'Add Guest',
                      message: `${item.name} has ${item.guestsRemaining} guest pass${item.guestsRemaining !== 1 ? 'es' : ''} left.`,
                      placeholder: 'Guest name',
                      submitLabel: 'Add Guest',
                      onSubmit: (guestName: string) => checkInGuestMutation.mutate({ memberEmail: item.email, guestName }),
                    }),
                  });
                }
                if (item.compsRemaining > 0) {
                  opts.push({
                    text: `Add Comp (${item.compsRemaining} left)`,
                    onPress: () => setPrompt?.({
                      title: 'Add Comp',
                      message: `${item.name} has ${item.compsRemaining} comp${item.compsRemaining !== 1 ? 's' : ''} left this year.`,
                      placeholder: 'Comp recipient name',
                      submitLabel: 'Add Comp',
                      onSubmit: (compName: string) => addCompMutation.mutate({ memberEmail: item.email, compName, reason: 'VIP' }),
                    }),
                  });
                }
                if (isManager) {
                  opts.push({
                    text: 'Admin Comp (no member quota)',
                    onPress: () => setPrompt?.({
                      title: 'Admin Comp',
                      message: `Issue a free comp for this event under your name. ${item.name} won't have a quota deducted.`,
                      placeholder: 'Recipient name',
                      submitLabel: 'Issue Comp',
                      onSubmit: async (compName: string) => {
                        try {
                          const now = new Date().toISOString();
                          await supabase.from('comps').insert({
                            event_id: event.id,
                            name: compName,
                            email: null,
                            status: 'checked_in',
                            notes: `Issued by admin ${currentUserEmail || ''}`,
                            check_in_time: now,
                            approved_by: currentUserEmail || null,
                          });
                          await supabase.from('event_check_ins').insert({
                            event_id: event.id,
                            user_email: `comp+admin+${Date.now()}@d216.local`,
                            user_name: compName,
                            check_in_method: 'manual',
                            check_in_time: now,
                            notes: `Admin comp by ${currentUserEmail || 'staff'}`,
                          });
                          Vibration.vibrate(50);
                          Toast.show({ type: 'success', text1: 'Admin Comp Issued', text2: compName, position: 'top' });
                        } catch (e: any) {
                          Toast.show({ type: 'error', text1: 'Comp Failed', text2: e.message, position: 'top' });
                        }
                      },
                    }),
                  });
                }
                opts.push({ text: 'Cancel', style: 'cancel' as const });
                Alert.alert('Add to Check-in', item.name, opts);
              }}
              style={{ backgroundColor: COLORS.purple + '20', borderRadius: RADIUS.sm, paddingHorizontal: 7, paddingVertical: 3, flexDirection: 'row', alignItems: 'center', gap: 2 }}
              activeOpacity={0.7}
            >
              <Icon name="add" size={11} color={COLORS.purple} />
              <Text style={{ color: COLORS.purple, fontWeight: '700', fontSize: 10 }}>
                +Guest/Comp
              </Text>
            </TouchableOpacity>
          )}
          {item.isCheckedIn ? (
            <TouchableOpacity
              onPress={() => {
                if (!item.undo) return;
                Alert.alert('Undo check-in?', `Mark ${item.name} as not in.`, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Undo', style: 'destructive', onPress: () => item.undo() },
                ]);
              }}
              style={{
                backgroundColor: COLORS.success + '20',
                borderRadius: RADIUS.sm, paddingHorizontal: SPACING.sm, paddingVertical: 5,
                minWidth: 64, alignItems: 'center',
              }}
              activeOpacity={0.7}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <Icon name="checkmark" size={12} color={COLORS.success} />
                <Text style={{ color: COLORS.success, fontWeight: '700', fontSize: 11 }}>In · Undo</Text>
              </View>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={item.checkIn}
              style={{
                backgroundColor: COLORS.primary,
                borderRadius: RADIUS.sm, paddingHorizontal: SPACING.sm, paddingVertical: 5,
                minWidth: 64, alignItems: 'center',
              }}
              activeOpacity={0.7}
            >
              <Text style={{ color: COLORS.white, fontWeight: '700', fontSize: 11 }}>Check In</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Expanded management drawer (admin/manager only) */}
      {isExpanded && (
        <View style={{ paddingHorizontal: SPACING.sm, paddingBottom: SPACING.sm, paddingTop: 0, borderTopWidth: 1, borderTopColor: COLORS.cardBorder + '40' }}>
          {/* Ticket details for ticketed RSVPs */}
          {(item.ticketType || item.amountPaid != null || item.phone || item.externalId || item.barcode) && (
            <View style={{ marginTop: SPACING.sm, padding: SPACING.sm, backgroundColor: COLORS.cardBg + '60', borderRadius: RADIUS.sm, gap: 4 }}>
              {item.ticketType && (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: COLORS.textMuted, fontSize: 10 }}>Ticket Type</Text>
                  <Text style={{ color: COLORS.white, fontSize: 11, fontWeight: '600', flex: 1, textAlign: 'right' }} numberOfLines={1}>{item.ticketType}</Text>
                </View>
              )}
              {item.amountPaid != null && (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: COLORS.textMuted, fontSize: 10 }}>Amount Paid</Text>
                  <Text style={{ color: item.amountPaid > 0 ? COLORS.success : COLORS.textMuted, fontSize: 11, fontWeight: '700' }}>{item.amountPaid > 0 ? `$${item.amountPaid.toFixed(2)}` : 'Free'}</Text>
                </View>
              )}
              {item.phone && (
                <TouchableOpacity onPress={() => Linking.openURL(`tel:${item.phone}`)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ color: COLORS.textMuted, fontSize: 10 }}>Phone</Text>
                  <Text style={{ color: COLORS.primary, fontSize: 11, fontWeight: '600' }}>{item.phone} \u2197</Text>
                </TouchableOpacity>
              )}
              {item.externalId && (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: COLORS.textMuted, fontSize: 10 }}>Order ID</Text>
                  <Text style={{ color: COLORS.textSecondary, fontSize: 10, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }}>{item.externalId}</Text>
                </View>
              )}
              {item.checkInCode && (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: COLORS.textMuted, fontSize: 10 }}>Check-in Code</Text>
                  <Text style={{ color: COLORS.textSecondary, fontSize: 10, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' }}>{item.checkInCode}</Text>
                </View>
              )}
            </View>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs, marginTop: SPACING.sm }}>
            {/* View profile */}
            {member && (
              <ManageBtn icon="person" color={COLORS.textSecondary} label="Profile"
                onPress={() => navigation.navigate('MemberProfile', { member })} />
            )}

            {/* Assign Task */}
            <ManageBtn icon="checklist" color={COLORS.cyan} label="Task"
              onPress={() => navigation.navigate('StaffVolunteerManagement', { assignTo: item.name })} />

            {/* Role picker (admin only) */}
            {isAdmin && (
              <ManageBtn icon="users" color={COLORS.warning} label={`Role${userRole ? `: ${userRole}` : ''}`}
                onPress={() => {
                  Alert.alert(
                    'Set Role',
                    `${item.name}\nCurrent: ${userRole || 'member (default)'}`,
                    [
                      ...ROLES.map(r => ({
                        text: `${userRole === r ? '\u2713 ' : ''}${r.toUpperCase()}`,
                        onPress: () => updateMemberRoleMutation.mutate({ email: item.email, role: r }),
                      })),
                      { text: 'Cancel', style: 'cancel' as const },
                    ]
                  );
                }} />
            )}

            {/* Tier picker (admin only) */}
            {isAdmin && member && (
              <ManageBtn icon="membership" color={COLORS.tierMarquee} label={`Tier${member.membership_tier ? `: ${member.membership_tier}` : ''}`}
                onPress={() => {
                  Alert.alert(
                    'Set Tier',
                    `${item.name}\nCurrent: ${member.membership_tier || '—'}`,
                    [
                      ...TIERS.map(t => ({
                        text: `${member.membership_tier === t ? '\u2713 ' : ''}${t.toUpperCase()}`,
                        onPress: () => updateMemberTierMutation.mutate({ id: member.id, tier: t }),
                      })),
                      { text: 'Cancel', style: 'cancel' as const },
                    ]
                  );
                }} />
            )}

            {/* Edit member (full management) */}
            {member && (
              <ManageBtn icon="edit" color={COLORS.secondary} label="Edit"
                onPress={() => navigation.navigate('MainTabs', { screen: 'People', params: { editMember: member } })} />
            )}
          </View>
        </View>
      )}

      {/* Per-member discount QR modal */}
      {discountUrl && (
        <QRFullscreenModal
          visible={showDiscountQR}
          onClose={() => setShowDiscountQR(false)}
          url={discountUrl}
          title={`50% Off · ${item.name}`}
          subtitle="Scan to buy this event's Eventbrite ticket with your Online-member discount applied"
          variant="discount"
        />
      )}
    </Animated.View>
  );
}

function ManageBtn({ icon, color, label, onPress }: any) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={{
        flexDirection: 'row', alignItems: 'center', gap: 4,
        backgroundColor: color + '20',
        borderWidth: 1, borderColor: color + '40',
        borderRadius: RADIUS.sm,
        paddingHorizontal: 8, paddingVertical: 5,
      }}
    >
      <Icon name={icon} size={11} color={color} />
      <Text style={{ color, fontSize: 10, fontWeight: '700' }}>{label}</Text>
    </TouchableOpacity>
  );
}

/* ═════════════════════════════════════════════════════════════
   EventbriteDoorQRs — two QR cards for the door:
     • Regular ticket URL  (non-members buy at full price)
     • Online-Member 50% discount URL  (Online-tier members)
   Hidden when the event has no eventbrite_id.
   ═══════════════════════════════════════════════════════════ */
function EventbriteDoorQRs({ event }: { event: any }) {
  const ebId = getEventbriteId(event);
  const { data: discountCode } = useAppSetting('eventbrite_online_discount_code');
  const [activeModal, setActiveModal] = useState<null | 'regular' | 'discount'>(null);

  if (!ebId) return null;

  const regularUrl = buildRegularUrl(ebId);
  // Default to D216GUESTS50 if app_settings hasn't been seeded yet — same code
  // is used across every event so every event always gets a discount QR.
  const effectiveDiscount = discountCode || 'D216GUESTS50';
  const discountUrl = buildDiscountUrl(ebId, effectiveDiscount);

  return (
    <Card style={{ marginBottom: SPACING.lg, padding: SPACING.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: SPACING.sm }}>
        <Icon name="qr" size={16} color={COLORS.primary} />
        <Text style={{ color: COLORS.white, fontSize: 14, fontWeight: '800', letterSpacing: 0.3 }}>
          Scan to get tickets
        </Text>
      </View>
      <Text style={{ color: COLORS.textMuted, fontSize: 11, marginBottom: SPACING.md }}>
        Tap a QR to enlarge — point your camera or hold up to a friend's phone.
      </Text>

      <View style={{ flexDirection: 'row', gap: SPACING.sm }}>
        <EventbriteQR
          url={regularUrl}
          label="Buy Tickets"
          sublabel="Regular price"
          variant="regular"
          onPress={() => setActiveModal('regular')}
        />
        <EventbriteQR
          url={discountUrl}
          label="50% Off — Members"
          sublabel="D216 member discount"
          variant="discount"
          onPress={() => setActiveModal('discount')}
        />
      </View>

      <QRFullscreenModal
        visible={activeModal === 'regular'}
        onClose={() => setActiveModal(null)}
        url={regularUrl}
        title={event?.title || 'Buy Ticket'}
        subtitle="Scan to buy a ticket on Eventbrite (full price)"
        variant="regular"
      />
      <QRFullscreenModal
        visible={activeModal === 'discount'}
        onClose={() => setActiveModal(null)}
        url={discountUrl}
        title={event?.title || 'Member 50% Off'}
        subtitle="Scan to buy with the D216 member 50% discount applied"
        variant="discount"
      />
    </Card>
  );
}

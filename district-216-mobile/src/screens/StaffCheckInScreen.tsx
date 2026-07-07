import React, { useState, useMemo, useRef, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Alert, StyleSheet, FlatList, Animated, Vibration, ActivityIndicator, Modal } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { supabase } from '../api/supabase';
import { useAuth } from '../lib/AuthContext';
import { COLORS, SPACING, RADIUS, ROLE_COLORS, PEOPLE_GROUP_COLORS } from '../lib/theme';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { LoadingScreen, HeaderBack, SearchBar, TabBar } from '../components/ui/Common';
import { Icon } from '../components/ui/Icon';
import { KeyboardModalOverlay } from '../components/ui/KeyboardSheet';
import { format } from 'date-fns';
import { useTonightEvent } from '../hooks/useTonightEvent';
import { GUEST_LIMITS } from '../lib/membership';
import { recordSignIn, removeSignIn } from '../lib/signIns';

/** Fire-and-forget check-in confirmation email. Skips synthetic addresses. */
const sendCheckInEmail = (params: { email?: string | null; name?: string | null; eventTitle?: string | null }) => {
  const { email, name, eventTitle } = params;
  if (!email || !eventTitle) return;
  if (!email.includes('@') || email.endsWith('@d216.local')) return;
  if (email.startsWith('guest+') || email.startsWith('comp+')) return;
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

export default function StaffCheckInScreen({ navigation }: any) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [searchQuery, setSearchQuery] = useState('');
  const [checkInMethod, setCheckInMethod] = useState('search');
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [scanResult, setScanResult] = useState<any>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [checkingInKey, setCheckingInKey] = useState<string | null>(null);
  // Cross-platform guest-name prompt (Alert.prompt is iOS-only).
  const [guestPrompt, setGuestPrompt] = useState<{ memberEmail: string; memberName: string; remaining: number } | null>(null);
  const [guestNameDraft, setGuestNameDraft] = useState('');
  const bannerOpacity = useRef(new Animated.Value(0)).current;

  const showBanner = useCallback((type: 'success' | 'error', message: string) => {
    if (type === 'success') {
      setSuccessBanner(message);
      setErrorBanner(null);
      Vibration.vibrate(50);
    } else {
      setErrorBanner(message);
      setSuccessBanner(null);
      Vibration.vibrate([0, 100, 50, 100]);
    }
    bannerOpacity.setValue(0);
    Animated.sequence([
      Animated.timing(bannerOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.delay(2500),
      Animated.timing(bannerOpacity, { toValue: 0, duration: 400, useNativeDriver: true }),
    ]).start(() => {
      setSuccessBanner(null);
      setErrorBanner(null);
    });
  }, [bannerOpacity]);

  const { data: tonightEvent } = useTonightEvent();

  const { data: volunteers = [] } = useQuery({
    queryKey: ['volunteers', tonightEvent?.id],
    queryFn: async () => { const { data, error } = await supabase.from('volunteers').select('*').eq('event_id', tonightEvent.id); if (error) throw error; return data ?? []; },
    enabled: !!tonightEvent,
  });

  const { data: comps = [] } = useQuery({
    queryKey: ['comps', tonightEvent?.id],
    queryFn: async () => { const { data, error } = await supabase.from('comps').select('*').eq('event_id', tonightEvent.id); if (error) throw error; return data ?? []; },
    enabled: !!tonightEvent,
  });

  const { data: rsvps = [] } = useQuery({
    queryKey: ['rsvps', tonightEvent?.id],
    queryFn: async () => { const { data, error } = await supabase.from('rsvps').select('*').eq('event_id', tonightEvent.id).neq('status', 'canceled'); if (error) throw error; return data ?? []; },
    enabled: !!tonightEvent,
  });

  const { data: allMembers = [] } = useQuery({
    queryKey: ['all-members-for-checkin'],
    queryFn: async () => { const { data, error } = await supabase.from('members').select('*'); if (error) throw error; return data ?? []; },
    enabled: !!user && !!tonightEvent,
  });

  const { data: eventCheckIns = [] } = useQuery({
    queryKey: ['event-check-ins', tonightEvent?.id],
    queryFn: async () => { const { data, error } = await supabase.from('event_check_ins').select('*').eq('event_id', tonightEvent.id).is('checked_out_at', null); if (error) throw error; return data ?? []; },
    enabled: !!tonightEvent,
    staleTime: 10000,
  });

  const checkInVolunteerMutation = useMutation({
    mutationFn: async ({ id, name, email }: any) => {
      setCheckingInKey(`vol-${id}`);
      const now = new Date().toISOString();
      const { error: e1 } = await supabase.from('volunteers').update({ status: 'checked_in', check_in_time: now }).eq('id', id);
      if (e1) throw e1;
      const { error: e2 } = await supabase.from('event_check_ins').insert({ event_id: tonightEvent.id, user_email: email || '', user_name: name || 'Volunteer', check_in_time: now, check_in_method: 'manual' });
      if (e2) throw e2;
    },
    onSuccess: (_, vars) => {
      setCheckingInKey(null);
      queryClient.invalidateQueries({ queryKey: ['volunteers'] });
      queryClient.invalidateQueries({ queryKey: ['event-check-ins'] });
      sendCheckInEmail({ email: vars.email, name: vars.name, eventTitle: tonightEvent?.title });
      recordSignIn({ eventId: tonightEvent?.id ?? null, eventTitle: tonightEvent?.title ?? null, name: vars.name || 'Volunteer', email: vars.email || null, signInType: 'volunteer', source: 'staff' });
      showBanner('success', `${vars.name || 'Volunteer'} checked in!`);
    },
    onError: (error: any) => { setCheckingInKey(null); showBanner('error', error.message || 'Check-in failed'); },
  });

  const checkInCompMutation = useMutation({
    mutationFn: async ({ id, name, email }: any) => {
      setCheckingInKey(`comp-${id}`);
      const now = new Date().toISOString();
      const { error: e1 } = await supabase.from('comps').update({ status: 'checked_in', check_in_time: now }).eq('id', id);
      if (e1) throw e1;
      const { error: e2 } = await supabase.from('event_check_ins').insert({ event_id: tonightEvent.id, user_email: email || '', user_name: name || 'Comp', check_in_time: now, check_in_method: 'manual' });
      if (e2) throw e2;
    },
    onSuccess: (_, vars) => {
      setCheckingInKey(null);
      queryClient.invalidateQueries({ queryKey: ['comps'] });
      queryClient.invalidateQueries({ queryKey: ['event-check-ins'] });
      sendCheckInEmail({ email: vars.email, name: vars.name, eventTitle: tonightEvent?.title });
      recordSignIn({ eventId: tonightEvent?.id ?? null, eventTitle: tonightEvent?.title ?? null, name: vars.name || 'Comp', email: vars.email || null, signInType: 'comp', source: 'staff' });
      showBanner('success', `${vars.name || 'Comp'} checked in!`);
    },
    onError: (error: any) => { setCheckingInKey(null); showBanner('error', error.message || 'Check-in failed'); },
  });

  const checkInRSVPMutation = useMutation({
    mutationFn: async (rsvp: any) => {
      setCheckingInKey(`rsvp-${rsvp.id}`);
      const { error } = await supabase.from('event_check_ins').insert({
        event_id: tonightEvent.id,
        user_email: rsvp.user_email,
        user_name: rsvp.user_name,
        check_in_time: new Date().toISOString(),
        check_in_method: checkInMethod === 'qr' ? 'qr_code' : 'manual',
      });
      if (error) throw error;

      // Sync check-in to Eventbrite if this is an Eventbrite ticket
      if (rsvp.source === 'eventbrite' && rsvp.id) {
        try {
          await supabase.functions.invoke('update-eventbrite-attendance', {
            body: { rsvp_id: rsvp.id },
          });
        } catch (ebError) {
          console.warn('Eventbrite sync warning:', (ebError as any)?.message);
          // Non-fatal; local check-in succeeded
        }
      }
    },
    onSuccess: (_, rsvp) => {
      setCheckingInKey(null);
      queryClient.invalidateQueries({ queryKey: ['event-check-ins'] });
      queryClient.invalidateQueries({ queryKey: ['rsvps'] });
      sendCheckInEmail({ email: rsvp.user_email, name: rsvp.user_name, eventTitle: tonightEvent?.title });
      const member = getMemberForEmail(rsvp.user_email);
      recordSignIn({ eventId: tonightEvent?.id ?? null, eventTitle: tonightEvent?.title ?? null, memberId: member?.id ?? null, name: rsvp.user_name || 'Guest', email: rsvp.user_email || null, signInType: member?.membership_tier ? 'member' : 'walk_in', source: checkInMethod === 'qr' ? 'qr_scan' : 'manual' });
      showBanner('success', `${rsvp.user_name || 'Guest'} checked in!`);
    },
    onError: (error: any) => { setCheckingInKey(null); showBanner('error', error.message || 'Check-in failed'); },
  });

  const checkInGuestMutation = useMutation({
    mutationFn: async ({ memberEmail, guestName }: any) => {
      const member = allMembers.find((m: any) => m.created_by === memberEmail);
      if (!member) throw new Error('Member not found');
      if (member.guests_remaining <= 0) throw new Error('No guest passes remaining');

      const { error: e1 } = await supabase.from('guest_entries').insert({
        event_id: tonightEvent.id,
        member_email: memberEmail,
        member_name: member.name || member.created_by,
        guest_name: guestName,
        check_in_time: new Date().toISOString(),
        status: 'checked_in',
      });
      if (e1) throw e1;

      const { error: e2 } = await supabase.from('members').update({ guests_remaining: member.guests_remaining - 1 }).eq('id', member.id);
      if (e2) throw e2;

      // Mirror to event_check_ins so analytics + counts pick it up.
      await supabase.from('event_check_ins').insert({
        event_id: tonightEvent.id,
        user_email: `guest+${memberEmail}+${Date.now()}@d216.local`,
        user_name: guestName,
        check_in_method: 'manual',
        check_in_time: new Date().toISOString(),
        notes: `Guest of ${member.name || member.created_by}`,
      });
    },
    onSuccess: (_, { memberEmail, guestName }) => {
      queryClient.invalidateQueries({ queryKey: ['guest-entries'] });
      queryClient.invalidateQueries({ queryKey: ['all-members-for-checkin'] });
      const hostMember = allMembers.find((m: any) => m.created_by === memberEmail || m.email === memberEmail);
      recordSignIn({ eventId: tonightEvent?.id ?? null, eventTitle: tonightEvent?.title ?? null, memberId: hostMember?.id ?? null, name: guestName, email: null, signInType: 'member_guest', source: 'staff', guestOfMemberId: hostMember?.id ?? null });
      showBanner('success', 'Guest checked in and pass deducted');
    },
    onError: (error: any) => showBanner('error', error.message || 'Guest check-in failed'),
  });

  // ── All hooks/computed values must come BEFORE any early return ──

  const getMemberForEmail = (email: string) => allMembers.find((m: any) => m.created_by === email || m.email === email);

  const checkedInEmails = new Set(eventCheckIns.map((c: any) => (c.user_email || '').toLowerCase()));

  // group: 'nonmember' (yellow) | 'member' (green) | 'staff' (blue family)
  const [groupFilter, setGroupFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');

  // Staff role (volunteer/manager/admin), if any, for a given email — drives
  // the Staff sub-color (light blue / dark blue / orange).
  const staffRoleForEmail = (email: string) => {
    const m = getMemberForEmail(email);
    const roles: string[] = Array.isArray(m?.roles) ? m.roles : [m?.role || 'member'];
    if (roles.includes('admin')) return 'admin';
    if (roles.includes('manager')) return 'manager';
    if (roles.includes('volunteer')) return 'volunteer';
    return null;
  };

  const unifiedPeople = useMemo(() => {
    const people: any[] = [];
    const seen = new Set<string>();

    // Volunteers (event sign-ups) — Staff group, light blue
    volunteers.forEach((v: any) => {
      const key = `vol-${v.id}`;
      if (seen.has(key)) return;
      seen.add(key);
      const staffRole = staffRoleForEmail(v.email) || 'volunteer';
      people.push({
        id: v.id, key, name: v.name, email: v.email,
        personType: 'volunteer', personGroup: 'staff', staffRole, memberTier: null,
        isCheckedIn: v.status === 'checked_in',
        checkIn: () => checkInVolunteerMutation.mutate({ id: v.id, name: v.name, email: v.email }),
      });
    });

    // Comps — Non-Members group, yellow
    comps.forEach((c: any) => {
      const key = `comp-${c.id}`;
      if (seen.has(key)) return;
      seen.add(key);
      people.push({
        id: c.id, key, name: c.name, email: c.email,
        personType: 'comp', personGroup: 'nonmember', memberTier: null,
        isCheckedIn: c.status === 'checked_in',
        checkIn: () => checkInCompMutation.mutate({ id: c.id, name: c.name, email: c.email }),
      });
    });

    // RSVPs (that are not already listed above)
    rsvps.forEach((r: any) => {
      const emailKey = (r.user_email || '').toLowerCase();
      if (seen.has(`rsvp-${emailKey}`)) return;
      seen.add(`rsvp-${emailKey}`);
      const member = getMemberForEmail(r.user_email);
      const tierLimit = GUEST_LIMITS[member?.membership_tier] || 0;
      const guestsUsed = member?.guests_used_this_year || 0;
      const staffRole = staffRoleForEmail(r.user_email);
      people.push({
        id: r.id, key: `rsvp-${emailKey}`, name: r.user_name, email: r.user_email,
        personType: member?.membership_tier ? 'member' : 'rsvp',
        personGroup: staffRole ? 'staff' : member?.membership_tier ? 'member' : 'nonmember',
        staffRole,
        memberTier: member?.membership_tier || null,
        guestsRemaining: Math.max(0, tierLimit - guestsUsed),
        isCheckedIn: checkedInEmails.has(emailKey),
        checkIn: () => checkInRSVPMutation.mutate(r),
      });
    });

    // All other members (not RSVP'd but in the system)
    allMembers.forEach((m: any) => {
      const emailKey = (m.email || m.created_by || '').toLowerCase();
      if (!emailKey || seen.has(`rsvp-${emailKey}`) || seen.has(`member-${emailKey}`)) return;
      seen.add(`member-${emailKey}`);
      const staffRole = staffRoleForEmail(emailKey);
      people.push({
        id: m.id, key: `member-${emailKey}`,
        name: m.full_name || m.name || emailKey,
        email: emailKey,
        personType: 'member',
        personGroup: staffRole ? 'staff' : m.membership_tier ? 'member' : 'nonmember',
        staffRole,
        memberTier: m.membership_tier || null,
        guestsRemaining: Math.max(0, (GUEST_LIMITS[m.membership_tier] || 0) - (m.guests_used_this_year || 0)),
        isCheckedIn: checkedInEmails.has(emailKey),
        checkIn: () => checkInRSVPMutation.mutate({ user_email: emailKey, user_name: m.full_name || m.name || emailKey }),
      });
    });

    return people;
  }, [volunteers, comps, rsvps, allMembers, eventCheckIns]);

  const filteredPeople = useMemo(() => {
    let list = unifiedPeople;

    if (groupFilter !== 'all') {
      list = list.filter(p => p.personGroup === groupFilter);
    }
    if (groupFilter === 'member' && tierFilter !== 'all') {
      list = list.filter(p => p.memberTier === tierFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(p =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q)
      );
    }

    return list.sort((a, b) => {
      if (a.isCheckedIn !== b.isCheckedIn) return a.isCheckedIn ? 1 : -1;
      return (a.name || '').localeCompare(b.name || '');
    });
  }, [unifiedPeople, groupFilter, tierFilter, searchQuery]);

  const checkedInCount = unifiedPeople.filter(p => p.isCheckedIn).length;

  if (!tonightEvent) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: COLORS.background }} contentContainerStyle={{ padding: SPACING.lg, paddingTop: SPACING.xl }}>
        <HeaderBack title="Check-In Station" onBack={() => navigation.goBack()} />
        <Card style={{ padding: SPACING.xl, alignItems: 'center' }}>
          <Icon name="warning" size={48} color={COLORS.secondary} style={{ marginBottom: SPACING.md }} />
          <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold', marginBottom: SPACING.sm }}>No Event Selected</Text>
          <Text style={{ color: COLORS.textSecondary, textAlign: 'center', marginBottom: SPACING.lg }}>
            Please select an event as "Tonight's List" from Event Management
          </Text>
          <Button title="Go to Event Management" onPress={() => navigation.navigate('MainTabs', { screen: 'Events' })} />
        </Card>
      </ScrollView>
    );
  }

  /* ── Filter chip data — Non-Members (yellow) / Members (green) / Staff (blue family) ── */
  const GROUP_FILTERS = [
    { key: 'all', label: 'Everyone', color: COLORS.textSecondary },
    { key: 'nonmember', label: 'Non-Members', color: PEOPLE_GROUP_COLORS.nonMember },
    { key: 'member', label: 'Members', color: PEOPLE_GROUP_COLORS.member },
    { key: 'staff', label: 'Staff', color: PEOPLE_GROUP_COLORS.staff },
  ];

  const TIER_FILTERS = [
    { key: 'all', label: 'All Tiers' },
    { key: 'online', label: 'Online' },
    { key: 'tdh', label: 'TDH' },
    { key: 'marquee', label: 'Marquee' },
    { key: 'business', label: 'Business' },
  ];

  const PERSON_TYPE_LABELS: Record<string, string> = {
    volunteer: 'VOL',
    comp: 'COMP',
    member: 'MBR',
    rsvp: 'RSVP',
  };

  // Badge color follows the person's group: yellow (non-member), green (member),
  // or the staff sub-role color (Volunteers light blue / Managers dark blue / Admins orange).
  const colorForPerson = (item: any) => {
    if (item.personGroup === 'staff') return ROLE_COLORS[item.staffRole || 'volunteer'];
    if (item.personGroup === 'member') return PEOPLE_GROUP_COLORS.member;
    return PEOPLE_GROUP_COLORS.nonMember;
  };

  const renderPersonItem = ({ item }: { item: any }) => (
    <View
      key={item.key}
      style={{
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: item.isCheckedIn ? COLORS.cardBg + '60' : COLORS.cardBg,
        borderRadius: RADIUS.md,
        borderWidth: 1, borderColor: item.isCheckedIn ? COLORS.success + '30' : COLORS.cardBorder,
        padding: SPACING.md, marginBottom: SPACING.xs,
      }}
    >
      {/* Type badge */}
      <View style={{
        width: 40, height: 40, borderRadius: 20,
        backgroundColor: colorForPerson(item) + '25',
        alignItems: 'center', justifyContent: 'center', marginRight: SPACING.sm,
      }}>
        <Text style={{
          color: colorForPerson(item),
          fontSize: 10, fontWeight: '800', letterSpacing: 0.5,
        }}>
          {PERSON_TYPE_LABELS[item.personType] || '?'}
        </Text>
      </View>

      {/* Name & info */}
      <View style={{ flex: 1 }}>
        <Text style={{
          color: item.isCheckedIn ? COLORS.textSecondary : COLORS.white,
          fontWeight: '600', fontSize: 14,
          textDecorationLine: item.isCheckedIn ? 'line-through' : 'none',
        }}>{item.name}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
          <Text style={{ color: COLORS.textMuted, fontSize: 11 }}>{item.email}</Text>
          {item.memberTier && (
            <View style={{
              backgroundColor: COLORS.primary + '30', borderRadius: 4,
              paddingHorizontal: 5, paddingVertical: 1,
            }}>
              <Text style={{ color: COLORS.secondary, fontSize: 9, fontWeight: '700', textTransform: 'uppercase' }}>
                {item.memberTier}
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* Action buttons */}
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        {/* Guest add button for members with passes */}
        {item.guestsRemaining > 0 && !item.isCheckedIn && (
          <TouchableOpacity
            onPress={() => {
              setGuestNameDraft('');
              setGuestPrompt({ memberEmail: item.email, memberName: item.name, remaining: item.guestsRemaining });
            }}
            style={{
              backgroundColor: COLORS.purple + '20', borderRadius: RADIUS.md,
              paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 6,
            }}
            activeOpacity={0.7}
          >
            <Icon name="person-add" size={18} color={COLORS.purple} />
            <Text style={{ color: COLORS.purple, fontWeight: '700', fontSize: 13 }}>+Guest ({item.guestsRemaining})</Text>
          </TouchableOpacity>
        )}
        {/* Check-in button */}
        <TouchableOpacity
          onPress={item.isCheckedIn ? undefined : item.checkIn}
          disabled={item.isCheckedIn || checkingInKey === item.key}
          style={{
            backgroundColor: item.isCheckedIn ? COLORS.success + '20' : checkingInKey === item.key ? COLORS.primary + '80' : COLORS.primary,
            borderRadius: RADIUS.md,
            paddingHorizontal: 16, paddingVertical: 12,
            minWidth: 90, alignItems: 'center',
            flexDirection: 'row', justifyContent: 'center', gap: 6,
          }}
          activeOpacity={0.7}
        >
          {checkingInKey === item.key ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : item.isCheckedIn ? (
            <>
              <Icon name="checkmark-circle" size={20} color={COLORS.success} />
              <Text style={{ color: COLORS.success, fontWeight: '700', fontSize: 14 }}>In</Text>
            </>
          ) : (
            <>
              <Icon name="log-in-outline" size={20} color={COLORS.white} />
              <Text style={{ color: COLORS.white, fontWeight: '700', fontSize: 14 }}>Check In</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );

  const FilterChips = ({ items, active, onSelect }: { items: { key: string; label: string; color?: string }[], active: string, onSelect: (k: string) => void }) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: SPACING.sm }}>
      {items.map(f => {
        const chipColor = f.color || COLORS.primary;
        const isActive = active === f.key;
        return (
          <TouchableOpacity
            key={f.key}
            onPress={() => onSelect(f.key)}
            style={{
              backgroundColor: isActive ? chipColor : COLORS.cardBg,
              borderRadius: RADIUS.pill, paddingHorizontal: 14, paddingVertical: 7,
              marginRight: SPACING.xs, borderWidth: 1,
              borderColor: isActive ? chipColor : COLORS.cardBorder,
            }}
            activeOpacity={0.7}
          >
            <Text style={{
              color: isActive ? COLORS.white : COLORS.textSecondary,
              fontSize: 12, fontWeight: '600',
            }}>{f.label}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      {/* Success / Error Banner */}
      {(successBanner || errorBanner) && (
        <Animated.View style={{
          position: 'absolute', top: 60, left: SPACING.md, right: SPACING.md, zIndex: 100,
          backgroundColor: successBanner ? '#16a34a' : '#dc2626',
          borderRadius: RADIUS.md, padding: SPACING.md,
          flexDirection: 'row', alignItems: 'center', gap: SPACING.sm,
          opacity: bannerOpacity,
          shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8,
          elevation: 8,
        }}>
          <Icon name={successBanner ? 'checkmark-circle' : 'alert-circle'} size={22} color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15, flex: 1 }}>
            {successBanner || errorBanner}
          </Text>
        </Animated.View>
      )}
      <ScrollView contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100 }}>
        <HeaderBack title="Check-In Station" onBack={() => navigation.goBack()} />

        {/* Event Info */}
        <Card variant="blue" style={{ marginBottom: SPACING.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: 'bold' }}>{tonightEvent.title}</Text>
              <View style={{ flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.xs }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Icon name="calendar" size={12} color={COLORS.secondary} style={{ marginRight: 3 }} />
                  <Text style={{ color: COLORS.secondary, fontSize: 12 }}>{format(new Date(tonightEvent.date), 'MMM d, yyyy')}</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Icon name="clock" size={12} color={COLORS.secondary} style={{ marginRight: 3 }} />
                  <Text style={{ color: COLORS.secondary, fontSize: 12 }}>{format(new Date(tonightEvent.date), 'h:mm a')}</Text>
                </View>
              </View>
              {tonightEvent.location && (
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 3 }}>
                  <Icon name="location" size={12} color={COLORS.textMuted} style={{ marginRight: 3 }} />
                  <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>{tonightEvent.location}</Text>
                </View>
              )}
            </View>
            {/* Stats pill */}
            <View style={{
              backgroundColor: COLORS.success + '20', borderRadius: RADIUS.pill,
              paddingHorizontal: 10, paddingVertical: 4, alignItems: 'center',
            }}>
              <Text style={{ color: COLORS.success, fontSize: 18, fontWeight: '800' }}>{checkedInCount}</Text>
              <Text style={{ color: COLORS.success, fontSize: 9, fontWeight: '600' }}>checked in</Text>
            </View>
          </View>
        </Card>

        {/* Method Tabs */}
        <TabBar
          tabs={[
            { key: 'search', label: `List (${filteredPeople.length})` },
            { key: 'qr', label: 'Scan' },
          ]}
          activeTab={checkInMethod}
          onTabChange={setCheckInMethod}
        />

        {checkInMethod === 'search' && (
          <View style={{ marginTop: SPACING.sm }}>
            {/* Search */}
            <SearchBar value={searchQuery} onChangeText={setSearchQuery} placeholder="Search by name or email..." />

            {/* Filter: Non-Members / Members / Staff */}
            <View style={{ marginTop: SPACING.sm }}>
              <FilterChips items={GROUP_FILTERS} active={groupFilter} onSelect={setGroupFilter} />
            </View>

            {/* Filter: Member Tier (show only when filtering members) */}
            {groupFilter === 'member' && (
              <FilterChips items={TIER_FILTERS} active={tierFilter} onSelect={setTierFilter} />
            )}

            {/* Summary bar */}
            <View style={{
              flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
              marginBottom: SPACING.sm, paddingHorizontal: 2,
            }}>
              <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>
                {filteredPeople.length} {filteredPeople.length === 1 ? 'person' : 'people'}
                {searchQuery ? ` matching "${searchQuery}"` : ''}
              </Text>
              <Text style={{ color: COLORS.success, fontSize: 12, fontWeight: '600' }}>
                {filteredPeople.filter(p => p.isCheckedIn).length} / {filteredPeople.length} in
              </Text>
            </View>

            {/* People list */}
            {filteredPeople.map(item => renderPersonItem({ item }))}

            {filteredPeople.length === 0 && (
              <View style={{ alignItems: 'center', paddingVertical: SPACING.xl }}>
                <Icon name="search" size={32} color={COLORS.textMuted} style={{ marginBottom: SPACING.sm }} />
                <Text style={{ color: COLORS.textMuted, fontSize: 14 }}>No people found</Text>
              </View>
            )}
          </View>
        )}

      {checkInMethod === 'qr' && (
        <View style={{ marginTop: SPACING.lg }}>
          {!permission?.granted ? (
            <Card style={{ padding: SPACING.xl, alignItems: 'center' }}>
              <Icon name="camera" size={48} color={COLORS.white} style={{ marginBottom: SPACING.md }} />
              <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: 'bold', marginBottom: SPACING.sm }}>Camera Access Needed</Text>
              <Text style={{ color: COLORS.textSecondary, textAlign: 'center', marginBottom: SPACING.lg }}>
                Grant camera permission to scan QR codes for check-in
              </Text>
              <Button title="Allow Camera" onPress={requestPermission} />
            </Card>
          ) : scanResult ? (
            <Card style={{ padding: SPACING.xl, alignItems: 'center' }}>
              <View style={{
                width: 64, height: 64, borderRadius: 32,
                backgroundColor: scanResult.error ? 'rgba(239,68,68,0.2)' : 'rgba(34,197,94,0.2)',
                alignItems: 'center', justifyContent: 'center', marginBottom: SPACING.md,
              }}>
                <Icon name={scanResult.error ? 'close-circle' : 'checkmark-circle'} size={40}
                  color={scanResult.error ? '#EF4444' : COLORS.success} />
              </View>
              <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: 'bold', marginBottom: SPACING.sm, textAlign: 'center' }}>
                {scanResult.error ? 'Not Found' : `${scanResult.name}`}
              </Text>
              <Text style={{ color: COLORS.textSecondary, fontSize: 14, textAlign: 'center', marginBottom: SPACING.sm }}>
                {scanResult.error || `${scanResult.type} — ${scanResult.email}`}
              </Text>
              {!scanResult.error && scanResult.alreadyCheckedIn && (
                <Badge label="Already Checked In" color={COLORS.blue} style={{ marginBottom: SPACING.md }} />
              )}
              {!scanResult.error && !scanResult.alreadyCheckedIn && (
                <Button
                  title="Check In"
                  onPress={() => {
                    scanResult.checkIn();
                    setScanResult(null);
                    setScanned(false);
                  }}
                  style={{ marginBottom: SPACING.md, width: '100%' }}
                />
              )}
              <Button
                title="Scan Again"
                variant="outline"
                onPress={() => { setScanResult(null); setScanned(false); }}
                style={{ width: '100%' }}
              />
            </Card>
          ) : (
            <View>
              <View style={{
                borderRadius: RADIUS.lg, overflow: 'hidden',
                height: 320, marginBottom: SPACING.md,
              }}>
                <CameraView
                  style={{ flex: 1 }}
                  facing="back"
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={scanned ? undefined : ({ data }) => {
                    setScanned(true);
                    // QR data expected: email or JSON { email, name }
                    let email = '';
                    let name = '';
                    try {
                      const parsed = JSON.parse(data);
                      email = (parsed.email || '').toLowerCase().trim();
                      name = parsed.name || '';
                    } catch {
                      email = data.toLowerCase().trim();
                    }

                    if (!email) {
                      setScanResult({ error: 'Invalid QR code — no email found' });
                      return;
                    }

                    // Search across all lists
                    const volunteer = volunteers.find((v: any) => (v.email || '').toLowerCase() === email);
                    if (volunteer) {
                      setScanResult({
                        name: volunteer.name, email: volunteer.email, type: 'Volunteer',
                        alreadyCheckedIn: volunteer.status === 'checked_in',
                        checkIn: () => checkInVolunteerMutation.mutate({ id: volunteer.id }),
                      });
                      return;
                    }

                    const comp = comps.find((c: any) => (c.email || '').toLowerCase() === email);
                    if (comp) {
                      setScanResult({
                        name: comp.name, email: comp.email, type: 'Comp',
                        alreadyCheckedIn: comp.status === 'checked_in',
                        checkIn: () => checkInCompMutation.mutate({ id: comp.id }),
                      });
                      return;
                    }

                    const rsvp = rsvps.find((r: any) => (r.user_email || '').toLowerCase() === email);
                    if (rsvp) {
                      const alreadyIn = eventCheckIns.some((c: any) => c.user_email === rsvp.user_email);
                      const member = getMemberForEmail(rsvp.user_email);
                      setScanResult({
                        name: rsvp.user_name || name, email: rsvp.user_email,
                        type: member?.membership_tier ? 'Member' : 'Guest',
                        alreadyCheckedIn: alreadyIn,
                        checkIn: () => checkInRSVPMutation.mutate(rsvp),
                      });
                      return;
                    }

                    // Not on any list — check if they're a member at all
                    const memberRecord = allMembers.find((m: any) => (m.created_by || '').toLowerCase() === email || (m.email || '').toLowerCase() === email);
                    if (memberRecord) {
                      const alreadyIn = eventCheckIns.some((c: any) => (c.user_email || '').toLowerCase() === email);
                      setScanResult({
                        name: memberRecord.full_name || memberRecord.name || name || email,
                        email,
                        type: memberRecord.membership_tier ? 'Member' : 'Walk-in',
                        alreadyCheckedIn: alreadyIn,
                        checkIn: () => checkInRSVPMutation.mutate({ user_email: email, user_name: memberRecord.full_name || memberRecord.name || email }),
                      });
                      return;
                    }

                    setScanResult({ error: `No RSVP or record found for ${email}` });
                  }}
                />
                {/* Scanner overlay */}
                <View style={StyleSheet.absoluteFill} pointerEvents="none">
                  <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                    <View style={{
                      width: 220, height: 220, borderWidth: 2, borderColor: COLORS.primary,
                      borderRadius: RADIUS.md, backgroundColor: 'transparent',
                    }} />
                  </View>
                </View>
              </View>
              <Text style={{ color: COLORS.textSecondary, fontSize: 13, textAlign: 'center' }}>
                Point camera at a guest's QR code to check them in
              </Text>
            </View>
          )}
        </View>
      )}
    </ScrollView>

    {/* Cross-platform guest-name prompt */}
    <Modal
      visible={!!guestPrompt}
      transparent
      animationType="fade"
      onRequestClose={() => setGuestPrompt(null)}
    >
      <KeyboardModalOverlay style={{
        flex: 1, backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center', alignItems: 'center', padding: SPACING.lg,
      }}>
        <View style={{
          backgroundColor: COLORS.card, borderRadius: RADIUS.lg,
          padding: SPACING.lg, width: '100%', maxWidth: 400,
        }}>
          <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: '700', marginBottom: 6 }}>
            Add Guest
          </Text>
          <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginBottom: SPACING.md }}>
            {guestPrompt
              ? `${guestPrompt.memberName} has ${guestPrompt.remaining} guest pass${guestPrompt.remaining !== 1 ? 'es' : ''} left.`
              : ''}
          </Text>
          <TextInput
            value={guestNameDraft}
            onChangeText={setGuestNameDraft}
            placeholder="Guest name"
            placeholderTextColor={COLORS.textMuted}
            autoFocus
            style={{
              backgroundColor: COLORS.background, color: COLORS.white,
              borderRadius: RADIUS.md, padding: SPACING.md,
              fontSize: 16, marginBottom: SPACING.md,
              borderWidth: 1, borderColor: COLORS.border,
            }}
          />
          <View style={{ flexDirection: 'row', gap: SPACING.sm, justifyContent: 'flex-end' }}>
            <TouchableOpacity
              onPress={() => setGuestPrompt(null)}
              style={{ paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm }}
            >
              <Text style={{ color: COLORS.textSecondary, fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                const name = guestNameDraft.trim();
                if (!name || !guestPrompt) return;
                checkInGuestMutation.mutate({ memberEmail: guestPrompt.memberEmail, guestName: name });
                setGuestPrompt(null);
                setGuestNameDraft('');
              }}
              style={{
                backgroundColor: COLORS.primary, paddingHorizontal: SPACING.md,
                paddingVertical: SPACING.sm, borderRadius: RADIUS.md,
              }}
            >
              <Text style={{ color: COLORS.white, fontWeight: '700' }}>Add</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardModalOverlay>
    </Modal>
    </View>
  );
}

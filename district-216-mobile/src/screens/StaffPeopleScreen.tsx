import React, { useState, useMemo, useCallback } from 'react';
import {
  View, Text, ScrollView, FlatList, TouchableOpacity, Alert, Modal,
  RefreshControl, Switch, Linking, Platform, KeyboardAvoidingView,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from '@react-navigation/native';
import { isValid } from 'date-fns';
import { supabase } from '../api/supabase';
import { useAuth } from '../lib/AuthContext';
import { COLORS, SPACING, RADIUS, ROLE_COLORS, PEOPLE_GROUP_COLORS } from '../lib/theme';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { PromptModal, PromptConfig } from '../components/ui/PromptModal';
import { HeaderBack, SearchBar, StatsCard, LoadingScreen, TabBar } from '../components/ui/Common';
import { Icon } from '../components/ui/Icon';
import Toast from 'react-native-toast-message';
import { format } from 'date-fns';
import { recordSignIn, removeSignIn } from '../lib/signIns';
import { useTonightEvent } from '../hooks/useTonightEvent';
import { GUEST_LIMITS } from '../lib/membership';

// Top-level grouping replaces the old Members/Volunteers/Tasks tabs:
//   NON-MEMBERS (yellow) — ticket holders, guests, comps
//   MEMBERS     (green)  — the 4 paid membership tiers
//   STAFF       (blue family) — volunteers / managers / admins
type TabType = 'nonmembers' | 'members' | 'staff';
type RoleType = 'member' | 'volunteer' | 'manager' | 'admin';
type StaffRoleType = 'volunteer' | 'manager' | 'admin';
type NonMemberType = 'ticket' | 'guest' | 'comp';

const ROLES: RoleType[] = ['member', 'volunteer', 'manager', 'admin'];
const STAFF_ROLES: StaffRoleType[] = ['volunteer', 'manager', 'admin'];
const STAFF_ROLE_LABELS: Record<StaffRoleType, string> = {
  volunteer: 'Volunteers',
  manager: 'Managers',
  admin: 'Admins',
};

const TIERS = ['all', 'online', 'tdh', 'marquee', 'business'];
const TIER_LABELS: Record<string, string> = {
  online: 'Online',
  tdh: 'TDH',
  marquee: 'Marquee',
  business: 'Business',
};
const TIER_COLORS: Record<string, string> = {
  online: COLORS.tierOnline,
  tdh: COLORS.tierTDH,
  marquee: COLORS.tierMarquee,
  business: COLORS.tierBusiness,
};

const NON_MEMBER_FILTERS: { key: NonMemberType; label: string }[] = [
  { key: 'ticket', label: 'Ticket Holders' },
  { key: 'guest', label: 'Guests' },
  { key: 'comp', label: 'COMPS' },
];

/** Sync source badge shown next to a member's name (Circle.so / WooCommerce). */
function SyncSourceIcons({ member }: { member: any }) {
  if (!member?.circle_so_id && !member?.wordpress_id) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 3, marginLeft: 4 }}>
      {member.circle_so_id && (
        <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: COLORS.cyan + '30', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="chatbubbles" size={9} color={COLORS.cyan} />
        </View>
      )}
      {member.wordpress_id && (
        <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: COLORS.blue + '30', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="cart" size={9} color={COLORS.blue} />
        </View>
      )}
    </View>
  );
}

type ActivityFilter = 'all' | 'recent' | 'dormant' | 'never';
type SortBy = 'last_check_in' | 'name' | 'joined';

const ACTIVITY_FILTERS: { key: ActivityFilter; label: string }[] = [
  { key: 'all', label: 'Anytime' },
  { key: 'recent', label: 'Active (30d)' },
  { key: 'dormant', label: 'Dormant (>90d)' },
  { key: 'never', label: 'Never' },
];

const SORT_OPTIONS: { key: SortBy; label: string }[] = [
  { key: 'last_check_in', label: 'Last check-in' },
  { key: 'name', label: 'Name A–Z' },
  { key: 'joined', label: 'Recently joined' },
];

export default function StaffPeopleScreen({ navigation, route }: any) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabType>('members');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTier, setFilterTier] = useState('all');
  const [filterRoles, setFilterRoles] = useState<RoleType[]>([]);
  const [filterNonMember, setFilterNonMember] = useState<NonMemberType | 'all'>('all');

  // Members form state
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [editingMember, setEditingMember] = useState<any>(null);
  const [memberForm, setMemberForm] = useState({
    name: '', email: '', phone: '',
    membership_tier: '', roles: ['member'] as RoleType[],
    notes: '',
  });
  const [showRoleModal, setShowRoleModal] = useState<string | null>(null); // member ID

  // SMS compose state
  const [showSMSCompose, setShowSMSCompose] = useState<string | null>(null); // member ID
  const [smsTemplateId, setSMSTemplateId] = useState<string | null>(null);
  const [smsMessage, setSMSMessage] = useState('');

  // Activity filter + sort
  const [filterActivity, setFilterActivity] = useState<ActivityFilter>('all');
  const [sortBy, setSortBy] = useState<SortBy>('last_check_in');
  const [showSortPicker, setShowSortPicker] = useState(false);

  // Role modal — buffer pending changes, only save on Save
  const [pendingRoles, setPendingRoles] = useState<RoleType[]>([]);

  // Task assignment modal state
  const [showTaskModal, setShowTaskModal] = useState<string | null>(null); // member ID
  const [taskTitle, setTaskTitle] = useState('');
  const [taskStatus, setTaskStatus] = useState('assigned');

  // iOS Contacts import state

  // Queries
  const { data: rawMembers = [], isLoading: membersLoading, refetch: refetchMembers } = useQuery({
    queryKey: ['people-members'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('members')
        .select('*')
        .order('created_date', { ascending: false })
        .limit(500);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  // Deduplicate: same email OR same name = same person (handles DB-level duplicate rows)
  const members = useMemo(() => {
    const seen = new Set<string>();
    return rawMembers.filter((m: any) => {
      // Key by email first; if no email, key by name alone (not name+id, so null-email dupes are caught)
      const key = m.email?.toLowerCase().trim() || m.name?.toLowerCase().trim() || m.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [rawMembers]);

  const { data: smsTemplates = [] } = useQuery({
    queryKey: ['sms-templates'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sms_templates')
        .select('*')
        .order('category', { ascending: true });
      // Table may not exist yet — return empty list rather than crashing
      if (error) return [];
      return data ?? [];
    },
    enabled: !!user,
  });

  // Volunteers are derived from members with the 'volunteer' role — no separate table needed
  const volunteers: any[] = [];
  const volunteersLoading = false;

  const { data: tasks = [], isLoading: tasksLoading } = useQuery({
    queryKey: ['volunteer-assignments'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('volunteer_assignments')
        .select('*')
        .order('created_date', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const { data: tonightEvent } = useTonightEvent();

  // ── NON-MEMBERS: ticket holders, guests, comps — global (not per-event) ──
  const { data: ticketHolders = [] } = useQuery({
    queryKey: ['people-ticket-holders'],
    queryFn: async () => {
      const { data, error } = await supabase.from('rsvps').select('*').order('created_date', { ascending: false }).limit(300);
      if (error) return [];
      return data ?? [];
    },
    enabled: !!user,
  });

  const { data: nonMemberGuests = [] } = useQuery({
    queryKey: ['people-guests'],
    queryFn: async () => {
      const { data, error } = await supabase.from('guest_entries').select('*').order('check_in_time', { ascending: false }).limit(300);
      if (error) return [];
      return data ?? [];
    },
    enabled: !!user,
  });

  const { data: nonMemberComps = [] } = useQuery({
    queryKey: ['people-comps'],
    queryFn: async () => {
      const { data, error } = await supabase.from('comps').select('*').order('created_date', { ascending: false }).limit(300);
      if (error) return [];
      return data ?? [];
    },
    enabled: !!user,
  });

  const { data: engagementRows = [] } = useQuery({
    queryKey: ['member-engagement-all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('member_engagement')
        .select('member_id, last_check_in, lifetime_check_ins');
      if (error) return [];
      return data ?? [];
    },
    enabled: !!user,
  });

  const engagementMap = useMemo(() => {
    const m: Record<string, any> = {};
    engagementRows.forEach((r: any) => { m[r.member_id] = r; });
    return m;
  }, [engagementRows]);

  const { data: eventCheckIns = [] } = useQuery({
    queryKey: ['event-check-ins', tonightEvent?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('event_check_ins')
        .select('user_email')
        .eq('event_id', tonightEvent!.id)
        .is('checked_out_at', null);
      return data ?? [];
    },
    enabled: !!tonightEvent,
  });

  const checkedInEmailSet = useMemo(
    () => new Set(eventCheckIns.map((c: any) => (c.user_email || '').toLowerCase())),
    [eventCheckIns],
  );

  // Enriched member list with engagement + check-in status
  const enrichedMembers = useMemo(() => members.map((m: any) => {
    const eng = engagementMap[m.id];
    return {
      ...m,
      last_check_in: eng?.last_check_in ?? null,
      lifetime_check_ins: eng?.lifetime_check_ins ?? 0,
      email: m.email || m.created_by || '',
    };
  }), [members, engagementMap]);

  // Filters — scoped to whichever of the three top-level tabs is active
  const filteredMembers = useMemo(() => {
    const now = Date.now();
    return enrichedMembers.filter((m: any) => {
      const memberRoles: string[] = Array.isArray(m.roles) ? m.roles : [m.role || 'member'];
      const isStaffRole = memberRoles.some((r: string) => STAFF_ROLES.includes(r as StaffRoleType));

      // Tab scoping: MEMBERS = has a paid tier; STAFF = has a staff role
      if (activeTab === 'members' && !m.membership_tier) return false;
      if (activeTab === 'staff' && !isStaffRole) return false;

      const matchesSearch = !searchQuery ||
        (m.name?.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (m.email?.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (m.phone?.includes(searchQuery));
      const matchesTier = activeTab !== 'members' || filterTier === 'all' || m.membership_tier === filterTier;
      const matchesRoles = activeTab !== 'staff' || filterRoles.length === 0 ||
        filterRoles.some(r => memberRoles.includes(r));
      const lastTs = m.last_check_in ? new Date(m.last_check_in).getTime() : 0;
      let matchesActivity = true;
      if (filterActivity === 'recent') matchesActivity = lastTs > 0 && now - lastTs <= 30 * 86400_000;
      else if (filterActivity === 'dormant') matchesActivity = lastTs > 0 && now - lastTs > 90 * 86400_000;
      else if (filterActivity === 'never') matchesActivity = lastTs === 0;
      return matchesSearch && matchesTier && matchesRoles && matchesActivity;
    }).sort((a: any, b: any) => {
      if (sortBy === 'name') return (a.name || '').localeCompare(b.name || '');
      if (sortBy === 'joined') return new Date(b.created_date || 0).getTime() - new Date(a.created_date || 0).getTime();
      const ad = a.last_check_in ? new Date(a.last_check_in).getTime() : 0;
      const bd = b.last_check_in ? new Date(b.last_check_in).getTime() : 0;
      return bd - ad;
    });
  }, [enrichedMembers, searchQuery, filterTier, filterRoles, filterActivity, sortBy, activeTab]);

  // Counts for the three top-level tabs
  const memberTierCount = useMemo(() => enrichedMembers.filter((m: any) => !!m.membership_tier).length, [enrichedMembers]);
  const staffCount = useMemo(() => enrichedMembers.filter((m: any) => {
    const roles: string[] = Array.isArray(m.roles) ? m.roles : [m.role || 'member'];
    return roles.some((r: string) => STAFF_ROLES.includes(r as StaffRoleType));
  }).length, [enrichedMembers]);

  // NON-MEMBERS — unified + filtered by type, search
  const nonMemberPeople = useMemo(() => {
    const q = searchQuery.toLowerCase();
    const rows: { key: string; type: NonMemberType; name: string; email: string; date: string | null }[] = [];
    if (filterNonMember === 'all' || filterNonMember === 'ticket') {
      ticketHolders.forEach((r: any) => rows.push({
        key: `ticket-${r.id}`, type: 'ticket',
        name: r.user_name || r.user_email || 'Ticket holder', email: r.user_email || '',
        date: r.created_date || r.rsvp_date || null,
      }));
    }
    if (filterNonMember === 'all' || filterNonMember === 'guest') {
      nonMemberGuests.forEach((g: any) => rows.push({
        key: `guest-${g.id}`, type: 'guest',
        name: g.guest_name || 'Guest', email: g.member_email ? `Guest of ${g.member_name || g.member_email}` : '',
        date: g.check_in_time || null,
      }));
    }
    if (filterNonMember === 'all' || filterNonMember === 'comp') {
      nonMemberComps.forEach((c: any) => rows.push({
        key: `comp-${c.id}`, type: 'comp',
        name: c.name || 'Comp', email: c.role || '',
        date: c.check_in_time || c.created_date || null,
      }));
    }
    return rows.filter(r => !q || r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q))
      .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
  }, [ticketHolders, nonMemberGuests, nonMemberComps, filterNonMember, searchQuery]);

  // Mutations
  // Memberships are purchased through WooCommerce — this screen only edits
  // existing member records now, it never creates new ones.
  const saveMemberMutation = useMutation({
    mutationFn: async (data: any) => {
      if (!editingMember) return;
      const payload = {
        ...data,
        roles: data.roles,
        role: data.roles?.[0] || 'member', // legacy single-role field
      };
      const { error } = await supabase
        .from('members')
        .update(payload)
        .eq('id', editingMember.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['people-members'] });
      setShowMemberForm(false);
      setEditingMember(null);
      setMemberForm({
        name: '', email: '', phone: '',
        membership_tier: '', roles: ['member'],
        notes: '',
      });
      Toast.show({
        type: 'success',
        text1: 'Member updated',
        position: 'top',
      });
    },
    onError: (err: any) => {
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: err.message,
        position: 'top',
      });
    },
  });

  const deleteMemberMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('members').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['people-members'] });
      Toast.show({
        type: 'success',
        text1: 'Member deleted',
        position: 'top',
      });
    },
  });

  const updateMemberRolesMutation = useMutation({
    mutationFn: async ({ memberId, roles }: { memberId: string; roles: RoleType[] }) => {
      const { error } = await supabase
        .from('members')
        .update({ roles, role: roles?.[0] || 'member' })
        .eq('id', memberId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['people-members'] });
      setShowRoleModal(null);
      Toast.show({
        type: 'success',
        text1: 'Roles updated',
        position: 'top',
      });
    },
  });

  const checkInMemberMutation = useMutation({
    mutationFn: async (member: any) => {
      const email = (member.email || member.created_by || '').toLowerCase();
      const name = member.name || email;
      if (!email) throw new Error('Member has no email on file');
      if (!tonightEvent?.id) throw new Error('No event flagged for tonight');
      const { data: existing } = await supabase
        .from('event_check_ins')
        .select('id')
        .eq('event_id', tonightEvent.id)
        .eq('user_email', email)
        .is('checked_out_at', null)
        .limit(1);
      if (existing && existing.length > 0) return;
      const { error } = await supabase.from('event_check_ins').insert({
        event_id: tonightEvent.id,
        user_email: email,
        user_name: name,
        check_in_time: new Date().toISOString(),
        check_in_method: 'manual',
      });
      if (error) throw error;
      recordSignIn({ eventId: tonightEvent.id, eventTitle: tonightEvent.title, memberId: member.id ?? null, name, email, signInType: 'member', source: 'staff' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event-check-ins'] });
      Toast.show({ type: 'success', text1: 'Member checked in', position: 'top' });
    },
    onError: (err: any) => Toast.show({ type: 'error', text1: 'Check-in failed', text2: err.message, position: 'top' }),
  });

  const undoCheckInMutation = useMutation({
    mutationFn: async (member: any) => {
      const email = (member.email || member.created_by || '').toLowerCase();
      if (!email || !tonightEvent?.id) throw new Error('Cannot undo — missing event or email');
      const { error } = await supabase
        .from('event_check_ins')
        .delete()
        .eq('event_id', tonightEvent.id)
        .eq('user_email', email);
      if (error) throw error;
      removeSignIn({ eventId: tonightEvent.id, email, signInType: 'member' });
      return member.name || email;
    },
    onSuccess: (name: string) => {
      queryClient.invalidateQueries({ queryKey: ['event-check-ins'] });
      Toast.show({ type: 'success', text1: `${name} marked not in`, position: 'top' });
    },
    onError: (err: any) => Toast.show({ type: 'error', text1: 'Undo failed', text2: err.message, position: 'top' }),
  });

  const createTaskMutation = useMutation({
    mutationFn: async ({ memberId, title, status }: { memberId: string; title: string; status: string }) => {
      const member = members.find((m: any) => m.id === memberId);
      const { error } = await supabase.from('volunteer_assignments').insert({
        member_id: memberId,
        member_name: member?.name || '',
        volunteer_name: member?.name || '',
        volunteer_email: member?.email || '',
        notes: title,
        status,
        shift_id: null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['volunteer-assignments'] });
      setShowTaskModal(null);
      setTaskTitle('');
      setTaskStatus('assigned');
      Toast.show({ type: 'success', text1: 'Task assigned', position: 'top' });
    },
    onError: (err: any) => Toast.show({ type: 'error', text1: 'Error', text2: err.message, position: 'top' }),
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('volunteer_assignments').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['volunteer-assignments'] });
      Toast.show({ type: 'success', text1: 'Task removed', position: 'top' });
    },
  });

  const openNativeSMS = ({ memberId, message }: { memberId: string; message: string }) => {
    const member = members.find((m: any) => m.id === memberId);
    if (!member?.phone) {
      Toast.show({
        type: 'error',
        text1: 'No phone',
        text2: `${member?.name || 'Member'} has no phone number`,
        position: 'top',
      });
      return;
    }
    const encodedMessage = encodeURIComponent(message);
    const smsURL = `sms:${member.phone}?body=${encodedMessage}`;
    Linking.openURL(smsURL).catch(() => {
      Toast.show({
        type: 'error',
        text1: 'Failed to open SMS',
        position: 'top',
      });
    });
    // Close compose after launching native SMS
    setTimeout(() => {
      setShowSMSCompose(null);
      setSMSMessage('');
      setSMSTemplateId(null);
    }, 500);
  };

  const openEditMember = (member: any) => {
    setEditingMember(member);
    setMemberForm({
      name: member.name || '',
      email: member.email || '',
      phone: member.phone || '',
      membership_tier: member.membership_tier || '',
      roles: Array.isArray(member.roles) ? member.roles : [member.role || 'member'],
      notes: member.notes || '',
    });
    setShowMemberForm(true);
  };

  const handleCallMember = (phone: string, name: string) => {
    if (!phone) {
      Alert.alert('No phone number', `${name} has no phone number on file.`);
      return;
    }
    Linking.openURL(`tel:${phone}`);
  };

  const handleSMSMember = (phone: string, name: string) => {
    if (!phone) {
      Alert.alert('No phone number', `${name} has no phone number on file.`);
      return;
    }
    Linking.openURL(`sms:${phone}`);
  };

  // Refetch when screen comes into focus (handles app resume via tab switch)
  useFocusEffect(
    useCallback(() => {
      refetchMembers();
    }, [refetchMembers])
  );

  if (membersLoading || volunteersLoading || tasksLoading) {
    return <LoadingScreen message="Loading People..." />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <ScrollView
        style={{ flex: 1, backgroundColor: COLORS.background }}
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => { refetchMembers(); }} />}
      >
        <HeaderBack title="People" onBack={() => navigation.goBack()} />

        {/* Tab selector — Non-Members (yellow) / Members (green) / Staff (blue family) */}
        <TabBar
          tabs={[
            { key: 'nonmembers', label: `Non-Members (${nonMemberPeople.length})` },
            { key: 'members', label: `Members (${memberTierCount})` },
            { key: 'staff', label: `Staff (${staffCount})` },
          ]}
          activeTab={activeTab}
          onTabChange={(tab) => setActiveTab(tab as TabType)}
        />

        {/* Members / Staff tabs share the same member-card list — filteredMembers
            is already scoped to the active tab above. Memberships are purchased
            through WooCommerce, so there's no "Add Member" entry point here. */}
        {(activeTab === 'members' || activeTab === 'staff') && (
          <>
            <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.lg }}>
              <SearchBar
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={activeTab === 'members' ? 'Search members...' : 'Search staff...'}
              />

              {activeTab === 'members' ? (
                /* Tier filter — MEMBERS (green) */
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginTop: SPACING.md, marginBottom: SPACING.md }}
                >
                  {TIERS.map((tier) => {
                    const color = tier === 'all' ? PEOPLE_GROUP_COLORS.member : (TIER_COLORS[tier] || PEOPLE_GROUP_COLORS.member);
                    const active = filterTier === tier;
                    return (
                      <TouchableOpacity
                        key={tier}
                        onPress={() => setFilterTier(tier)}
                        style={{
                          paddingHorizontal: 12,
                          paddingVertical: 6,
                          borderRadius: RADIUS.full,
                          backgroundColor: active ? color : COLORS.cardBg,
                          borderWidth: 1,
                          borderColor: active ? color : COLORS.cardBorder,
                          marginRight: 8,
                        }}
                      >
                        <Text style={{ color: COLORS.white, fontSize: 12, fontWeight: active ? '600' : '400' }}>
                          {tier === 'all' ? 'All' : TIER_LABELS[tier] || tier}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              ) : (
                /* Staff role filter — STAFF (Volunteers light blue, Managers dark blue, Admins orange) */
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginTop: SPACING.md, marginBottom: SPACING.md }}
                >
                  {STAFF_ROLES.map((role) => (
                    <TouchableOpacity
                      key={role}
                      onPress={() => {
                        setFilterRoles((prev) =>
                          prev.includes(role)
                            ? prev.filter((r) => r !== role)
                            : [...prev, role]
                        );
                      }}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        borderRadius: RADIUS.full,
                        backgroundColor: filterRoles.includes(role) ? ROLE_COLORS[role] : COLORS.cardBg,
                        borderWidth: 1,
                        borderColor: filterRoles.includes(role) ? ROLE_COLORS[role] : COLORS.cardBorder,
                        marginRight: 8,
                      }}
                    >
                      <Text
                        style={{
                          color: COLORS.white,
                          fontSize: 12,
                          fontWeight: filterRoles.includes(role) ? '600' : '400',
                        }}
                      >
                        {STAFF_ROLE_LABELS[role]}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>

            {/* Activity filter */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: SPACING.md, paddingHorizontal: SPACING.lg }}
            >
              {ACTIVITY_FILTERS.map((af) => (
                <TouchableOpacity
                  key={af.key}
                  onPress={() => setFilterActivity(af.key)}
                  style={{
                    paddingHorizontal: 12, paddingVertical: 6,
                    borderRadius: RADIUS.full,
                    backgroundColor: filterActivity === af.key ? COLORS.success : COLORS.cardBg,
                    borderWidth: 1,
                    borderColor: filterActivity === af.key ? COLORS.success : COLORS.cardBorder,
                    marginRight: 8,
                  }}
                >
                  <Text style={{ color: COLORS.white, fontSize: 12, fontWeight: filterActivity === af.key ? '600' : '400' }}>
                    {af.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Sort bar */}
            <View style={{ paddingHorizontal: SPACING.lg, flexDirection: 'row', justifyContent: 'flex-end', marginBottom: SPACING.sm }}>
              <TouchableOpacity
                onPress={() => setShowSortPicker(true)}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: 6,
                  paddingHorizontal: 12, paddingVertical: 6,
                  borderRadius: RADIUS.full,
                  backgroundColor: COLORS.cardBg,
                  borderWidth: 1, borderColor: COLORS.cardBorder,
                }}
              >
                <Icon name="swap-vertical" size={13} color={COLORS.textSecondary} />
                <Text style={{ color: COLORS.textSecondary, fontSize: 12 }}>
                  {SORT_OPTIONS.find(s => s.key === sortBy)?.label ?? 'Sort'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Members list */}
            <View style={{ paddingHorizontal: SPACING.lg }}>
              {filteredMembers.length === 0 ? (
                <Text style={{ color: COLORS.textMuted, textAlign: 'center', paddingVertical: SPACING.lg }}>
                  No members found
                </Text>
              ) : (
                filteredMembers.map((member: any) => {
                  const memberRoles = Array.isArray(member.roles)
                    ? member.roles
                    : [member.role || 'member'];
                  const memberEmail = (member.email || member.created_by || '').toLowerCase();
                  const isCheckedIn = !!tonightEvent && !!memberEmail && checkedInEmailSet.has(memberEmail);
                  const guestLimit = GUEST_LIMITS[member.membership_tier] || 0;
                  const guestsUsed = member.guests_used_this_year || 0;
                  return (
                    <Card key={member.id} style={{
                      marginBottom: SPACING.md,
                      padding: SPACING.md,
                      borderWidth: isCheckedIn ? 1 : undefined,
                      borderColor: isCheckedIn ? COLORS.success + '60' : undefined,
                    }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm }}>
                            <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: 'bold' }}>
                              {member.name || member.full_name || 'Unknown'}
                            </Text>
                            <SyncSourceIcons member={member} />
                            {isCheckedIn && (
                              <Badge color={COLORS.success + '30'} textColor={COLORS.success}>Checked in</Badge>
                            )}
                          </View>
                          {memberEmail && (
                            <Text style={{ color: COLORS.textSecondary, fontSize: 12, marginTop: 4 }}>
                              {memberEmail}
                            </Text>
                          )}
                          {member.phone && (
                            <Text style={{ color: COLORS.textSecondary, fontSize: 12, marginTop: 2 }}>
                              {member.phone}
                            </Text>
                          )}
                          {member.last_check_in && isValid(new Date(member.last_check_in)) && (
                            <Text style={{ color: COLORS.textMuted, fontSize: 10, marginTop: 2 }}>
                              Last check-in: {format(new Date(member.last_check_in), 'MMM d, yyyy')}
                            </Text>
                          )}
                          <View style={{ flexDirection: 'row', gap: SPACING.xs, marginTop: SPACING.sm, flexWrap: 'wrap' }}>
                            {member.membership_tier && (
                              <Badge color={TIER_COLORS[member.membership_tier] || COLORS.primary}>
                                {TIER_LABELS[member.membership_tier] || member.membership_tier}
                              </Badge>
                            )}
                            {memberRoles.map((role: RoleType) => (
                              <Badge key={role} color={ROLE_COLORS[role]}>
                                {role}
                              </Badge>
                            ))}
                          </View>
                        </View>
                        <View style={{ gap: 8 }}>
                          {member.phone && (
                            <>
                              <TouchableOpacity
                                onPress={() => handleCallMember(member.phone, member.name)}
                                style={{
                                  width: 36, height: 36, borderRadius: 18,
                                  backgroundColor: COLORS.success + '25',
                                  alignItems: 'center', justifyContent: 'center',
                                }}
                              >
                                <Icon name="call" size={16} color={COLORS.success} />
                              </TouchableOpacity>
                              <TouchableOpacity
                                onPress={() => handleSMSMember(member.phone, member.name)}
                                style={{
                                  width: 36, height: 36, borderRadius: 18,
                                  backgroundColor: COLORS.blue + '25',
                                  alignItems: 'center', justifyContent: 'center',
                                }}
                              >
                                <Icon name="chatbubble" size={16} color={COLORS.blue} />
                              </TouchableOpacity>
                            </>
                          )}
                        </View>
                      </View>

                      {/* Guest tracker bar */}
                      {guestLimit > 0 && (
                        <View style={{ marginTop: SPACING.sm }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                            <Text style={{ color: COLORS.secondary, fontSize: 11 }}>Guests</Text>
                            <Text style={{ color: COLORS.textMuted, fontSize: 11 }}>{guestsUsed} / {guestLimit} used</Text>
                          </View>
                          <View style={{ height: 4, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 2, overflow: 'hidden' }}>
                            <View style={{
                              height: '100%',
                              borderRadius: 2,
                              backgroundColor: guestsUsed >= guestLimit ? COLORS.error : COLORS.primary,
                              width: `${Math.min((guestsUsed / guestLimit) * 100, 100)}%` as any,
                            }} />
                          </View>
                        </View>
                      )}

                      {member.notes && (
                        <Text style={{ color: COLORS.textMuted, fontSize: 12, marginTop: SPACING.sm }}>
                          {member.notes}
                        </Text>
                      )}

                      <View style={{ flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.md, flexWrap: 'wrap' }}>
                        {/* Check-in / Undo */}
                        {tonightEvent && !isCheckedIn && (
                          <Button
                            title="Check In"
                            size="sm"
                            variant="outline"
                            onPress={() => checkInMemberMutation.mutate(member)}
                            loading={checkInMemberMutation.isPending}
                          />
                        )}
                        {tonightEvent && isCheckedIn && (
                          <Button
                            title="Undo"
                            size="sm"
                            variant="outline"
                            onPress={() =>
                              Alert.alert(
                                'Undo Check-In',
                                `Mark ${member.name || 'this member'} as not checked in?`,
                                [
                                  { text: 'Cancel', style: 'cancel' },
                                  { text: 'Undo', style: 'destructive', onPress: () => undoCheckInMutation.mutate(member) },
                                ]
                              )
                            }
                          />
                        )}
                        <Button
                          title="Roles"
                          size="sm"
                          variant="outline"
                          onPress={() => setShowRoleModal(member.id)}
                        />
                        {member.phone && (
                          <Button
                            title="SMS"
                            size="sm"
                            variant="outline"
                            onPress={() => {
                              setShowSMSCompose(member.id);
                              setSMSMessage('');
                              setSMSTemplateId(null);
                            }}
                          />
                        )}
                        <Button
                          title="Profile"
                          size="sm"
                          variant="outline"
                          onPress={() => navigation.navigate('MemberProfile', { member })}
                        />
                        <Button
                          title="+ Task"
                          size="sm"
                          variant="outline"
                          onPress={() => {
                            setTaskTitle('');
                            setTaskStatus('assigned');
                            setShowTaskModal(member.id);
                          }}
                        />
                        <Button
                          title="Edit"
                          size="sm"
                          variant="outline"
                          onPress={() => openEditMember(member)}
                        />
                        <Button
                          title="Delete"
                          size="sm"
                          variant="danger"
                          onPress={() =>
                            Alert.alert(
                              'Delete Member',
                              `Delete "${member.name || 'Unknown'}"?`,
                              [
                                { text: 'Cancel', style: 'cancel' },
                                { text: 'Delete', style: 'destructive', onPress: () => deleteMemberMutation.mutate(member.id) },
                              ]
                            )
                          }
                        />
                      </View>
                    </Card>
                  );
                })
              )}
            </View>
          </>
        )}

        {/* Non-Members Tab — Ticket Holders / Guests / COMPS (yellow group) */}
        {activeTab === 'nonmembers' && (
          <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.lg }}>
            <SearchBar
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search non-members..."
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginTop: SPACING.md, marginBottom: SPACING.md }}
            >
              {(['all', ...NON_MEMBER_FILTERS.map((f) => f.key)] as const).map((key) => {
                const label = key === 'all' ? 'All' : NON_MEMBER_FILTERS.find((f) => f.key === key)?.label;
                const active = filterNonMember === key;
                return (
                  <TouchableOpacity
                    key={key}
                    onPress={() => setFilterNonMember(key as any)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: RADIUS.full,
                      backgroundColor: active ? PEOPLE_GROUP_COLORS.nonMember : COLORS.cardBg,
                      borderWidth: 1,
                      borderColor: active ? PEOPLE_GROUP_COLORS.nonMember : COLORS.cardBorder,
                      marginRight: 8,
                    }}
                  >
                    <Text style={{ color: COLORS.white, fontSize: 12, fontWeight: active ? '600' : '400' }}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {nonMemberPeople.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: SPACING.xl }}>
                <Icon name="ticket" size={40} color={COLORS.textMuted} style={{ marginBottom: SPACING.sm }} />
                <Text style={{ color: COLORS.textMuted, textAlign: 'center' }}>
                  No ticket holders, guests, or comps found.
                </Text>
              </View>
            ) : (
              nonMemberPeople.map((p: any) => {
                const typeLabel = NON_MEMBER_FILTERS.find((f) => f.key === p.type)?.label || p.type;
                return (
                  <Card key={p.key} style={{ marginBottom: SPACING.md, padding: SPACING.md }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: 'bold' }}>
                          {p.name || 'Unknown'}
                        </Text>
                        {p.email ? (
                          <Text style={{ color: COLORS.textSecondary, fontSize: 12, marginTop: 4 }}>{p.email}</Text>
                        ) : null}
                        {p.date && isValid(new Date(p.date)) ? (
                          <Text style={{ color: COLORS.textMuted, fontSize: 10, marginTop: 2 }}>
                            {format(new Date(p.date), 'MMM d, yyyy')}
                          </Text>
                        ) : null}
                        <View style={{ marginTop: SPACING.sm }}>
                          <Badge color={PEOPLE_GROUP_COLORS.nonMember + '30'} textColor={PEOPLE_GROUP_COLORS.nonMember}>
                            {typeLabel}
                          </Badge>
                        </View>
                      </View>
                    </View>
                  </Card>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* Member Edit Form Modal */}
      <Modal visible={showMemberForm} animationType="slide" presentationStyle="formSheet">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1, backgroundColor: COLORS.background }}
        >
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100 }}
            keyboardShouldPersistTaps="handled"
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.lg }}>
              <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: 'bold' }}>
                Edit Member
              </Text>
              <TouchableOpacity onPress={() => setShowMemberForm(false)}>
                <Icon name="close" size={24} color={COLORS.white} />
              </TouchableOpacity>
            </View>

            <Input
              label="Name"
              value={memberForm.name}
              onChangeText={(v) => setMemberForm({ ...memberForm, name: v })}
              placeholder="Full name"
            />
            <Input
              label="Email"
              value={memberForm.email}
              onChangeText={(v) => setMemberForm({ ...memberForm, email: v })}
              placeholder="email@example.com"
              containerStyle={{ marginTop: SPACING.md }}
            />
            <Input
              label="Phone"
              value={memberForm.phone}
              onChangeText={(v) => setMemberForm({ ...memberForm, phone: v })}
              placeholder="(555) 555-5555"
              containerStyle={{ marginTop: SPACING.md }}
            />
            <Input
              label="Membership Tier"
              value={memberForm.membership_tier}
              onChangeText={(v) => setMemberForm({ ...memberForm, membership_tier: v })}
              placeholder="online, tdh, marquee, business"
              containerStyle={{ marginTop: SPACING.md }}
            />
            <Input
              label="Notes"
              value={memberForm.notes}
              onChangeText={(v) => setMemberForm({ ...memberForm, notes: v })}
              placeholder="Internal notes"
              multiline
              containerStyle={{ marginTop: SPACING.md }}
            />

            <Button
              title="Update Member"
              onPress={() => saveMemberMutation.mutate(memberForm)}
              fullWidth
              style={{ marginTop: SPACING.lg }}
              loading={saveMemberMutation.isPending}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* Role Selection Modal — buffered, saves on Save */}
      <Modal
        visible={!!showRoleModal}
        animationType="slide"
        transparent
        onShow={() => {
          const member = members.find((m: any) => m.id === showRoleModal);
          setPendingRoles(
            Array.isArray(member?.roles) ? [...member.roles] : [member?.role || 'member']
          );
        }}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setShowRoleModal(null)}
          style={{ flex: 1 }}
        />
        <View style={{
          backgroundColor: COLORS.background,
          borderTopLeftRadius: RADIUS.lg,
          borderTopRightRadius: RADIUS.lg,
          padding: SPACING.lg,
          paddingBottom: 40,
        }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md }}>
            <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: 'bold' }}>
              Roles
            </Text>
            <TouchableOpacity onPress={() => setShowRoleModal(null)}>
              <Icon name="close" size={20} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>
          {showRoleModal && (() => {
            const member = members.find((m: any) => m.id === showRoleModal);
            return (
              <>
                {ROLES.map((role) => {
                  const active = pendingRoles.includes(role);
                  const color = ROLE_COLORS[role];
                  return (
                    <TouchableOpacity
                      key={role}
                      onPress={() => {
                        setPendingRoles(prev =>
                          prev.includes(role)
                            ? prev.filter(r => r !== role)
                            : [...prev, role]
                        );
                      }}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        paddingVertical: SPACING.md,
                        borderBottomWidth: 1,
                        borderBottomColor: COLORS.cardBorder,
                      }}
                    >
                      <View style={{
                        width: 26,
                        height: 26,
                        borderRadius: 7,
                        borderWidth: 2,
                        borderColor: active ? color : COLORS.textMuted,
                        backgroundColor: active ? color : 'transparent',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: SPACING.md,
                      }}>
                        {active && <Icon name="checkmark" size={14} color={COLORS.white} />}
                      </View>
                      <Text style={{
                        color: active ? color : COLORS.white,
                        fontSize: 15,
                        textTransform: 'capitalize',
                        fontWeight: active ? '700' : '400',
                        flex: 1,
                      }}>
                        {role}
                      </Text>
                      {active && (
                        <View style={{
                          paddingHorizontal: 10,
                          paddingVertical: 3,
                          borderRadius: RADIUS.full,
                          backgroundColor: color + '25',
                        }}>
                          <Text style={{ color, fontSize: 11, fontWeight: '600' }}>Selected</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
                <Button
                  title="Save Changes"
                  onPress={() => {
                    if (pendingRoles.length === 0) {
                      Alert.alert('No roles', 'Select at least one role.');
                      return;
                    }
                    updateMemberRolesMutation.mutate({
                      memberId: showRoleModal!,
                      roles: pendingRoles,
                    });
                  }}
                  fullWidth
                  style={{ marginTop: SPACING.lg }}
                  loading={updateMemberRolesMutation.isPending}
                />
              </>
            );
          })()}
        </View>
      </Modal>

      {/* SMS Compose Modal */}
      <Modal visible={!!showSMSCompose} animationType="slide" transparent>
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setShowSMSCompose(null)}
          style={{ flex: 1 }}
        />
        <View style={{
          backgroundColor: COLORS.cardBg,
          borderTopLeftRadius: RADIUS.lg,
          borderTopRightRadius: RADIUS.lg,
          padding: SPACING.lg,
          paddingBottom: 40,
          maxHeight: '80%',
        }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md }}>
            <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: 'bold' }}>
              Send SMS
            </Text>
            <TouchableOpacity onPress={() => setShowSMSCompose(null)}>
              <Icon name="close" size={20} color={COLORS.white} />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 400 }}>
            {/* Template selector */}
            <Text style={{ color: COLORS.textSecondary, fontSize: 12, fontWeight: '600', marginBottom: SPACING.sm }}>
              Template
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: SPACING.md }}>
              <TouchableOpacity
                onPress={() => {
                  setSMSTemplateId(null);
                  setSMSMessage('');
                }}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: RADIUS.full,
                  backgroundColor: !smsTemplateId ? COLORS.primary : COLORS.cardBg,
                  borderWidth: 1,
                  borderColor: !smsTemplateId ? COLORS.primary : COLORS.cardBorder,
                  marginRight: 8,
                }}
              >
                <Text style={{ color: COLORS.white, fontSize: 12, fontWeight: !smsTemplateId ? '600' : '400' }}>
                  Custom
                </Text>
              </TouchableOpacity>
              {smsTemplates.map((template: any) => (
                <TouchableOpacity
                  key={template.id}
                  onPress={() => {
                    setSMSTemplateId(template.id);
                    setSMSMessage(template.template_text);
                  }}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: RADIUS.full,
                    backgroundColor: smsTemplateId === template.id ? COLORS.primary : COLORS.cardBg,
                    borderWidth: 1,
                    borderColor: smsTemplateId === template.id ? COLORS.primary : COLORS.cardBorder,
                    marginRight: 8,
                  }}
                >
                  <Text style={{ color: COLORS.white, fontSize: 12, fontWeight: smsTemplateId === template.id ? '600' : '400' }}>
                    {template.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Message editor */}
            <Input
              label="Message"
              value={smsMessage}
              onChangeText={setSMSMessage}
              placeholder="Type your message..."
              multiline
              style={{ minHeight: 100 }}
            />

            {/* Character count */}
            <Text style={{ color: COLORS.textMuted, fontSize: 11, marginTop: SPACING.sm, marginBottom: SPACING.md }}>
              {smsMessage.length} / 160 characters
            </Text>

            {/* Send button */}
            <Button
              title="Send SMS"
              onPress={() => {
                if (!smsMessage.trim()) {
                  Alert.alert('Empty message', 'Please enter a message');
                  return;
                }
                openNativeSMS({
                  memberId: showSMSCompose!,
                  message: smsMessage,
                });
              }}
              fullWidth
              disabled={!smsMessage.trim()}
            />
          </ScrollView>
        </View>
      </Modal>

      {/* Sort Picker */}
      <Modal visible={showSortPicker} animationType="slide" transparent>
        <TouchableOpacity activeOpacity={1} onPress={() => setShowSortPicker(false)} style={{ flex: 1 }} />
        <View style={{
          backgroundColor: COLORS.cardBg, borderTopLeftRadius: RADIUS.lg, borderTopRightRadius: RADIUS.lg,
          padding: SPACING.lg, paddingBottom: 40,
        }}>
          <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: 'bold', marginBottom: SPACING.md }}>Sort By</Text>
          {SORT_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.key}
              onPress={() => { setSortBy(opt.key); setShowSortPicker(false); }}
              style={{
                flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                paddingVertical: SPACING.md, borderBottomWidth: 1, borderBottomColor: COLORS.cardBorder,
              }}
            >
              <Text style={{ color: COLORS.white, fontSize: 14 }}>{opt.label}</Text>
              {sortBy === opt.key && <Icon name="checkmark" size={18} color={COLORS.primary} />}
            </TouchableOpacity>
          ))}
        </View>
      </Modal>

      {/* Task Assignment Modal */}
      <Modal visible={!!showTaskModal} animationType="slide" transparent>
        <TouchableOpacity activeOpacity={1} onPress={() => setShowTaskModal(null)} style={{ flex: 1 }} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={{
            backgroundColor: COLORS.cardBg,
            borderTopLeftRadius: RADIUS.lg, borderTopRightRadius: RADIUS.lg,
            padding: SPACING.lg, paddingBottom: 40,
          }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md }}>
              <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: 'bold' }}>Assign Task</Text>
              <TouchableOpacity onPress={() => setShowTaskModal(null)}>
                <Icon name="close" size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            {showTaskModal && (() => {
              const member = members.find((m: any) => m.id === showTaskModal);
              return (
                <>
                  <Text style={{ color: COLORS.textSecondary, fontSize: 12, marginBottom: SPACING.sm }}>
                    Assigning to: <Text style={{ color: COLORS.white, fontWeight: '600' }}>{member?.name || 'Unknown'}</Text>
                  </Text>
                  <Input
                    label="Task"
                    value={taskTitle}
                    onChangeText={setTaskTitle}
                    placeholder="e.g. Work the door, Setup stage..."
                    autoFocus
                  />
                  <Text style={{ color: COLORS.textSecondary, fontSize: 12, fontWeight: '600', marginTop: SPACING.md, marginBottom: SPACING.sm }}>
                    Status
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: SPACING.md }}>
                    {['assigned', 'confirmed', 'checked_in', 'no_show'].map((s) => {
                      const colors: Record<string, string> = { assigned: COLORS.blue, confirmed: COLORS.success, checked_in: COLORS.primary, no_show: COLORS.error };
                      const active = taskStatus === s;
                      const color = colors[s] || COLORS.gray;
                      return (
                        <TouchableOpacity
                          key={s}
                          onPress={() => setTaskStatus(s)}
                          style={{
                            paddingHorizontal: 12, paddingVertical: 6,
                            borderRadius: RADIUS.full, marginRight: 8,
                            backgroundColor: active ? color + '30' : COLORS.cardBg,
                            borderWidth: 1, borderColor: active ? color : COLORS.cardBorder,
                          }}
                        >
                          <Text style={{ color: active ? color : COLORS.textSecondary, fontSize: 12, fontWeight: active ? '600' : '400', textTransform: 'capitalize' }}>
                            {s.replace('_', ' ')}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                  <Button
                    title="Assign Task"
                    onPress={() => {
                      if (!taskTitle.trim()) { Alert.alert('Enter a task'); return; }
                      createTaskMutation.mutate({ memberId: showTaskModal!, title: taskTitle.trim(), status: taskStatus });
                    }}
                    fullWidth
                    loading={createTaskMutation.isPending}
                  />
                </>
              );
            })()}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Toast />
    </View>
  );
}

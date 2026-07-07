import React, { useState, useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, Modal, RefreshControl } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../api/supabase';
import { useAuth } from '../lib/AuthContext';
import { COLORS, SPACING, RADIUS } from '../lib/theme';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { HeaderBack, StatsCard, LoadingScreen, SearchBar } from '../components/ui/Common';
import { Icon } from '../components/ui/Icon';
import { format } from 'date-fns';
import { AnalyticsPanel } from './AnalyticsScreen';
import { useMailchimpSubscribers } from '../hooks/useMailchimpSubscribers';

const ROLE_META: Record<string, { label: string; color: string; icon: string; desc: string }> = {
  admin: { label: 'Admin', color: COLORS.warning, icon: 'shield', desc: 'Full platform access' },
  manager: { label: 'Manager', color: COLORS.blue, icon: 'briefcase', desc: 'Staff ops, events, members' },
  volunteer: { label: 'Volunteer', color: COLORS.success, icon: 'hand-left', desc: 'Check-in, tonight list' },
  member: { label: 'Member', color: COLORS.gray, icon: 'person', desc: 'Public access only' },
};
const ROLES = ['admin', 'manager', 'volunteer', 'member'];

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

export default function AdminScreen({ navigation }: any) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [rolePickerMember, setRolePickerMember] = useState<any>(null);
  const [accessSearch, setAccessSearch] = useState('');
  const { count: mailchimpCount } = useMailchimpSubscribers();

  // ── Data Queries ──
  const { data: members = [], isRefetching, refetch } = useQuery({
    queryKey: ['admin-members'],
    queryFn: async () => { const { data, error } = await supabase.from('members').select('*').order('created_date', { ascending: false }).limit(500); if (error) throw error; return data ?? []; },
    enabled: !!user,
  });

  const { data: events = [] } = useQuery({
    queryKey: ['admin-events'],
    queryFn: async () => { const { data, error } = await supabase.from('events').select('*').order('date', { ascending: false }).limit(100); if (error) throw error; return data ?? []; },
    enabled: !!user,
  });

  // Authoritative role source (public.users) — members.role can drift.
  const { data: usersRolesData = [] } = useQuery({
    queryKey: ['users-roles'],
    queryFn: async () => { const { data } = await supabase.from('users').select('email, role'); return data || []; },
    enabled: !!user,
    staleTime: 30_000,
  });
  const userRoleMap = useMemo(
    () => new Map((usersRolesData as any[]).map((u: any) => [(u.email || '').toLowerCase(), u.role])),
    [usersRolesData]
  );
  const roleFor = (m: any): string => {
    const e = (m?.user_email || m?.email || m?.created_by || '').toLowerCase();
    return userRoleMap.get(e) || m?.role || 'member';
  };

  const roleUpdateMutation = useMutation({
    mutationFn: async ({ member, role }: { member: any; role: string }) => {
      const email = (member?.user_email || member?.email || member?.created_by || '').toLowerCase();
      if (!email) throw new Error('Member has no email on file');
      // SECURITY DEFINER RPC — updates public.users.role + public.members.role + audit log.
      // Direct table updates are blocked by RLS on users.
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

  // ── Computed Stats ──
  const now = new Date();
  const upcomingEvents = events.filter((e: any) => new Date(e.date) >= now)
    .sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const recentMembers = members.slice(0, 3);
  const roleCounts = ROLES.reduce((acc, r) => {
    acc[r] = members.filter((m: any) => roleFor(m) === r).length;
    return acc;
  }, {} as Record<string, number>);

  // Access control filtered list
  const accessMembers = members.filter((m: any) => {
    if (!accessSearch) return true;
    const q = accessSearch.toLowerCase();
    return (m.full_name || m.name || '').toLowerCase().includes(q) ||
           (m.email || '').toLowerCase().includes(q);
  });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 120 }}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={COLORS.primary} />}
    >
      <HeaderBack title="Admin Panel" onBack={() => navigation.goBack()} />

      {/* ═══ Live Stats Row ═══ */}
      <View style={{ flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.xl }}>
        <StatsCard
          title="Members" value={members.length} subtitle="total" color={COLORS.primary}
          onPress={() => navigation.navigate('MainTabs', { screen: 'People' })}
        />
        <StatsCard
          title="Subscribers" value={mailchimpCount} subtitle="MailChimp" color={COLORS.warning}
        />
        <StatsCard
          title="Events" value={events.length} subtitle="total" color={COLORS.purple}
          onPress={() => navigation.navigate('MainTabs', { screen: 'Events' })}
        />
      </View>

      {/* ═══ Managers Dashboard Card ═══ */}
      <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold', marginBottom: SPACING.md }}>
        Admin Controls
      </Text>

      <TouchableOpacity
        onPress={() => navigation.navigate('MainTabs', { screen: 'Dashboard' })}
        activeOpacity={0.8}
      >
        <Card variant="highlighted" style={{ marginBottom: SPACING.md, padding: SPACING.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.md }}>
            <View style={{
              width: 44, height: 44, borderRadius: 22,
              backgroundColor: COLORS.primary + '30', alignItems: 'center', justifyContent: 'center',
              marginRight: SPACING.md,
            }}>
              <Icon name="bar-chart" size={22} color={COLORS.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: 'bold' }}>Managers Dashboard</Text>
              <Text style={{ color: COLORS.textSecondary, fontSize: 12 }}>Full operations center</Text>
            </View>
            <Icon name="forward" size={18} color={COLORS.textMuted} />
          </View>
          {/* Live widget: tonight's event or next upcoming — tap to open detail */}
          {upcomingEvents.length > 0 && (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={(e) => {
                e.stopPropagation?.();
                navigation.navigate('EventDetail', { event: upcomingEvents[0] });
              }}
              style={{
                backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: RADIUS.md,
                padding: SPACING.md, marginBottom: SPACING.md,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ color: COLORS.textMuted, fontSize: 10, fontWeight: '600' }}>
                  NEXT EVENT
                </Text>
                <Icon name="forward" size={14} color={COLORS.textMuted} />
              </View>
              <Text style={{ color: COLORS.white, fontSize: 14, fontWeight: '600' }}>
                {upcomingEvents[0].title}
              </Text>
              <Text style={{ color: COLORS.textSecondary, fontSize: 12 }}>
                {format(new Date(upcomingEvents[0].date), "MMM d 'at' h:mm a")}
              </Text>
            </TouchableOpacity>
          )}
          <View style={{ flexDirection: 'row', gap: SPACING.sm }}>
            <QuickAction icon="calendar" color={COLORS.blue} label="Events" onPress={() => navigation.navigate('MainTabs', { screen: 'Events' })} />
            <QuickAction icon="people" color={COLORS.success} label="Members" onPress={() => navigation.navigate('MainTabs', { screen: 'People' })} />
            <QuickAction icon="check-circle" color={COLORS.green} label="Check-In" onPress={() => navigation.navigate('StaffCheckIn')} />
            <QuickAction icon="scan" color={COLORS.purple} label="Scanner" onPress={() => navigation.navigate('EventScanner')} />
          </View>
        </Card>
      </TouchableOpacity>

      {/* Subscription Plans / Subscriptions sections retired — memberships are
          purchased through WooCommerce now, not managed here. */}

      {/* ═══ Analytics — embedded directly, no longer a separate page ═══ */}
      <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold', marginTop: SPACING.md, marginBottom: SPACING.sm }}>
        Analytics
      </Text>
      <AnalyticsPanel navigation={navigation} />

      {/* Sync runs automatically via cron (cron-tickets every 30m, cron-circle every 6h)
          and on-demand via webhooks. Manual sync UI was removed — health is visible
          in the Analytics section above. */}

      {/* ═══ ACCESS CONTROL SECTION ═══ */}
      <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold', marginBottom: SPACING.sm }}>
        Access Control
      </Text>
      <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginBottom: SPACING.md }}>
        Manage user roles and platform permissions
      </Text>

      {/* Role Breakdown */}
      <View style={{ flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md }}>
        {ROLES.map(r => (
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
            <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: 'bold', marginTop: 4 }}>
              {roleCounts[r]}
            </Text>
            <Text style={{ color: ROLE_META[r].color, fontSize: 10, fontWeight: '600' }}>
              {ROLE_META[r].label}s
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Permissions Reference */}
      <Card style={{ marginBottom: SPACING.md, padding: SPACING.lg }}>
        <Text style={{ color: COLORS.white, fontSize: 14, fontWeight: '700', marginBottom: SPACING.md }}>
          Role Permissions
        </Text>
        {[
          { role: 'admin', perms: 'Everything — billing, plans, sync, members, events, roles, media' },
          { role: 'manager', perms: 'Staff dashboard, events, members, venues, volunteers, door sales' },
          { role: 'volunteer', perms: "Check-in station, tonight's list, event checklist, own volunteer data" },
          { role: 'member', perms: 'Browse events, RSVP, community, shop, profile — public access only' },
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
              <Text style={{ color: ROLE_META[item.role].color, fontSize: 12, fontWeight: '700' }}>
                {ROLE_META[item.role].label}
              </Text>
              <Text style={{ color: COLORS.textMuted, fontSize: 11, lineHeight: 16 }}>{item.perms}</Text>
            </View>
          </View>
        ))}
      </Card>

      {/* Member Role Search + List */}
      <SearchBar
        value={accessSearch}
        onChangeText={setAccessSearch}
        placeholder="Search members by name, email, or role..."
      />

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
                  <Text style={{ color: COLORS.white, fontSize: 14, fontWeight: '600' }}>
                    {m.full_name || m.name || 'Unnamed'}
                  </Text>
                  <Text style={{ color: COLORS.textMuted, fontSize: 11 }}>{m.email}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setRolePickerMember(m)}
                  style={{
                    flexDirection: 'row', alignItems: 'center',
                    backgroundColor: meta.color + '20',
                    borderWidth: 1, borderColor: meta.color + '50',
                    borderRadius: RADIUS.pill, paddingHorizontal: SPACING.md, paddingVertical: 6,
                  }}
                >
                  <Text style={{ color: meta.color, fontSize: 12, fontWeight: '700', marginRight: 4 }}>
                    {meta.label}
                  </Text>
                  <Icon name="chevron-down" size={12} color={meta.color} />
                </TouchableOpacity>
              </View>
            </Card>
          );
        })}
        {accessMembers.length > 15 && (
          <TouchableOpacity onPress={() => navigation.navigate('MainTabs', { screen: 'People' })} style={{ alignItems: 'center', paddingVertical: SPACING.md }}>
            <Text style={{ color: COLORS.secondary, fontSize: 13 }}>
              View all {accessMembers.length} members →
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* ═══ Role Picker Modal ═══ */}
      <Modal visible={!!rolePickerMember} transparent animationType="fade" onRequestClose={() => setRolePickerMember(null)}>
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: SPACING.xl }}
          activeOpacity={1}
          onPress={() => setRolePickerMember(null)}
        >
          <TouchableOpacity activeOpacity={1}>
            <Card style={{ padding: SPACING.xl, backgroundColor: COLORS.background }}>
              <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: 'bold', marginBottom: 4 }}>
                Change Role
              </Text>
              <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginBottom: SPACING.lg }}>
                {rolePickerMember?.full_name || rolePickerMember?.name || rolePickerMember?.email}
              </Text>

              {ROLES.map(r => {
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
                        ]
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

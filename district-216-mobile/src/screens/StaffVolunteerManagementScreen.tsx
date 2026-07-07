import React, { useState, useMemo } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, Alert, Modal, Linking,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format, isValid } from 'date-fns';
import { supabase } from '../api/supabase';
import { useAuth } from '../lib/AuthContext';
import { COLORS, SPACING, RADIUS } from '../lib/theme';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { KeyboardModalOverlay } from '../components/ui/KeyboardSheet';
import { HeaderBack, StatsCard, LoadingScreen, TabBar, SearchBar } from '../components/ui/Common';
import { Icon } from '../components/ui/Icon';

// ─── Constants ──────────────────────────────────────────────────────────────
//
// "Roles" doubles as the Pre-Made Task List: each row (e.g. "Door/Check-In",
// "Bar", "Setup/Teardown") is a reusable task, editable here, then assigned
// to a volunteer for a specific event in the Assign flow.

const ASSIGNMENT_STATUSES = ['assigned', 'confirmed', 'checked_in', 'no_show'];
const STATUS_COLORS: Record<string, string> = {
  assigned: COLORS.blue,
  confirmed: COLORS.success,
  checked_in: COLORS.primary,
  no_show: COLORS.error,
};

const MEMBER_ROLE_COLORS: Record<string, string> = {
  member: COLORS.roleMember,
  volunteer: COLORS.roleVolunteer,
  manager: COLORS.roleManager,
  admin: COLORS.roleAdmin,
};

const VOL_FILTERS = ['All', 'Confirmed', 'Checked In', 'Not Yet'] as const;
type VolFilter = typeof VOL_FILTERS[number];

// ─── Sub-components ───────────────────────────────────────────────────────────

function ChipSelector({
  label,
  options,
  selected,
  onSelect,
  colorMap,
  getLabel,
}: {
  label: string;
  options: string[];
  selected: string;
  onSelect: (v: string) => void;
  colorMap?: Record<string, string>;
  getLabel?: (v: string) => string;
}) {
  return (
    <View style={{ marginTop: SPACING.md }}>
      <Text style={{ color: COLORS.textSecondary, fontSize: 12, fontWeight: '600', marginBottom: SPACING.sm }}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {options.map((opt) => {
          const active = selected === opt;
          const color = (colorMap && colorMap[opt]) || COLORS.primary;
          return (
            <TouchableOpacity key={opt} onPress={() => onSelect(opt)} style={{
              paddingHorizontal: SPACING.md,
              paddingVertical: SPACING.sm,
              borderRadius: RADIUS.full,
              backgroundColor: active ? color + '30' : COLORS.cardBg,
              borderWidth: 1,
              borderColor: active ? color : COLORS.cardBorder,
              marginRight: SPACING.sm,
            }}>
              <Text style={{ color: active ? color : COLORS.textSecondary, fontSize: 13, fontWeight: active ? '600' : '400' }}>
                {getLabel ? getLabel(opt) : opt}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

function VolunteerMemberCard({
  member,
  assignmentStatus,
  onAssign,
  onViewProfile,
}: {
  member: any;
  assignmentStatus?: string;
  onAssign?: () => void;
  onViewProfile?: () => void;
}) {
  const memberRoles: string[] = Array.isArray(member.roles) ? member.roles : [member.role || 'member'];
  return (
    <TouchableOpacity activeOpacity={onViewProfile ? 0.8 : 1} onPress={onViewProfile}>
      <Card style={{ marginBottom: SPACING.md, padding: SPACING.md }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1, marginRight: SPACING.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, flexWrap: 'wrap' }}>
              <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: 'bold' }}>
                {member.name || member.full_name || 'Unknown'}
              </Text>
              {assignmentStatus && (
                <Badge color={STATUS_COLORS[assignmentStatus] || COLORS.gray}>{assignmentStatus.replace('_', ' ')}</Badge>
              )}
            </View>
            {member.email && (
              <Text style={{ color: COLORS.textSecondary, fontSize: 12, marginTop: 2 }}>{member.email}</Text>
            )}
            {member.phone && (
              <Text style={{ color: COLORS.textSecondary, fontSize: 12, marginTop: 2 }}>{member.phone}</Text>
            )}
            <View style={{ flexDirection: 'row', gap: SPACING.xs, marginTop: SPACING.sm, flexWrap: 'wrap' }}>
              {memberRoles.map((role: string) => (
                <Badge key={role} color={MEMBER_ROLE_COLORS[role] || COLORS.gray}>{role}</Badge>
              ))}
            </View>
          </View>
          <View style={{ alignItems: 'center', gap: SPACING.sm }}>
            {member.phone && (
              <>
                <TouchableOpacity
                  onPress={() => Linking.openURL(`tel:${member.phone}`)}
                  style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.success + '25', alignItems: 'center', justifyContent: 'center' }}
                >
                  <Icon name="call" size={15} color={COLORS.success} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => Linking.openURL(`sms:${member.phone}`)}
                  style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.blue + '25', alignItems: 'center', justifyContent: 'center' }}
                >
                  <Icon name="chatbubble" size={15} color={COLORS.blue} />
                </TouchableOpacity>
              </>
            )}
            {onAssign && (
              <TouchableOpacity
                onPress={onAssign}
                style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.primary + '25', alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon name="add" size={20} color={COLORS.primary} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Card>
    </TouchableOpacity>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function StaffVolunteerManagementScreen({ navigation }: any) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('tasklist');

  // ── Task (role) state — the Pre-Made Task List ──
  const [showRoleForm, setShowRoleForm] = useState(false);
  const [editingRole, setEditingRole] = useState<any>(null);
  const [roleForm, setRoleForm] = useState({ name: '', description: '', responsibilities: '' });

  // ── Assignment modal state: Select Event > Select Task > Assign to Volunteer ──
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignMember, setAssignMember] = useState<any>(null);
  const [assignEventId, setAssignEventId] = useState('');
  const [assignRoleId, setAssignRoleId] = useState('');
  const [assignStatus, setAssignStatus] = useState('assigned');
  const [assignNotes, setAssignNotes] = useState('');

  // ── All Vols state ──
  const [volSearch, setVolSearch] = useState('');
  const [volFilter, setVolFilter] = useState<VolFilter>('All');

  // ── Add from Members modal state ──
  const [showAddFromMembersModal, setShowAddFromMembersModal] = useState(false);
  const [addVolSearch, setAddVolSearch] = useState('');

  // ─── Queries ───────────────────────────────────────────────────────────────

  const { data: roles = [], isLoading: rolesLoading } = useQuery({
    queryKey: ['volunteer-roles'],
    queryFn: async () => {
      const { data, error } = await supabase.from('volunteer_roles').select('*');
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const { data: events = [] } = useQuery({
    queryKey: ['volunteer-assign-events'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('events')
        .select('id, title, date')
        .order('date', { ascending: true })
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ['volunteer-assignments'],
    queryFn: async () => {
      const { data, error } = await supabase.from('volunteer_assignments').select('*');
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const { data: rawMembers = [] } = useQuery({
    queryKey: ['people-members'],
    queryFn: async () => {
      const { data, error } = await supabase.from('members').select('*').order('created_date', { ascending: false }).limit(500);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  // Deduplicate: same email OR same name = same person (handles DB-level duplicate rows)
  const allMembers = useMemo(() => {
    const seen = new Set<string>();
    return rawMembers.filter((m: any) => {
      const key = m.email?.toLowerCase().trim() || m.name?.toLowerCase().trim() || m.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [rawMembers]);

  // Members with volunteer role
  const volunteerMembers = useMemo(() =>
    allMembers.filter((m: any) => {
      const roles: string[] = Array.isArray(m.roles) ? m.roles : [m.role || 'member'];
      return roles.includes('volunteer');
    }),
    [allMembers],
  );

  // Filtered volunteers for All Vols tab
  const filteredVolunteers = useMemo(() => {
    const assignedIds = new Set(
      assignments.filter((a: any) => a.status === 'confirmed').map((a: any) => a.volunteer_id),
    );
    const checkedInIds = new Set(
      assignments.filter((a: any) => a.status === 'checked_in').map((a: any) => a.volunteer_id),
    );
    const anyAssignedIds = new Set(assignments.map((a: any) => a.volunteer_id));

    return volunteerMembers.filter((m: any) => {
      const matchesSearch = !volSearch ||
        m.name?.toLowerCase().includes(volSearch.toLowerCase()) ||
        m.email?.toLowerCase().includes(volSearch.toLowerCase()) ||
        m.phone?.includes(volSearch);
      let matchesFilter = true;
      if (volFilter === 'Confirmed') matchesFilter = assignedIds.has(m.id);
      else if (volFilter === 'Checked In') matchesFilter = checkedInIds.has(m.id);
      else if (volFilter === 'Not Yet') matchesFilter = !anyAssignedIds.has(m.id);
      return matchesSearch && matchesFilter;
    });
  }, [volunteerMembers, volSearch, volFilter, assignments]);

  // Member lookup map
  const memberMap = useMemo(() => {
    const m: Record<string, any> = {};
    allMembers.forEach((mem: any) => { m[mem.id] = mem; });
    return m;
  }, [allMembers]);

  // Event lookup map
  const eventMap = useMemo(() => {
    const m: Record<string, any> = {};
    events.forEach((e: any) => { m[e.id] = e; });
    return m;
  }, [events]);

  // ─── Mutations ────────────────────────────────────────────────────────────

  const saveRoleMutation = useMutation({
    mutationFn: async (data: any) => {
      if (editingRole) {
        const { error } = await supabase.from('volunteer_roles').update(data).eq('id', editingRole.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('volunteer_roles').insert(data);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['volunteer-roles'] });
      setShowRoleForm(false);
      setEditingRole(null);
      setRoleForm({ name: '', description: '', responsibilities: '' });
    },
    onError: (e: any) => Alert.alert('Error', e.message),
  });

  const deleteRoleMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('volunteer_roles').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['volunteer-roles'] }),
  });

  const saveAssignMutation = useMutation({
    mutationFn: async (data: any) => {
      const { error } = await supabase.from('volunteer_assignments').insert(data);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['volunteer-assignments'] });
      setShowAssignModal(false);
      setAssignMember(null);
      setAssignEventId('');
      setAssignRoleId('');
      setAssignStatus('assigned');
      setAssignNotes('');
    },
    onError: (e: any) => Alert.alert('Error', e.message),
  });

  // Promote a non-volunteer member to volunteer role
  const addVolunteerMutation = useMutation({
    mutationFn: async (member: any) => {
      const currentRoles: string[] = Array.isArray(member.roles) ? member.roles : [member.role || 'member'];
      if (currentRoles.includes('volunteer')) return; // already a volunteer
      const newRoles = [...new Set([...currentRoles, 'volunteer'])];
      const { error } = await supabase
        .from('members')
        .update({ roles: newRoles, role: 'volunteer' })
        .eq('id', member.id);
      if (error) throw error;
    },
    onSuccess: (_, member) => {
      queryClient.invalidateQueries({ queryKey: ['people-members'] });
      Alert.alert('Added!', `${member.name || 'Member'} has been added as a volunteer.`);
    },
    onError: (e: any) => Alert.alert('Error', e.message),
  });

  // ─── Form helpers ─────────────────────────────────────────────────────────

  const roleName = (id: string) => roles.find((r: any) => r.id === id)?.name || '';

  const openAssignModal = (member: any) => {
    setAssignMember(member);
    setAssignEventId(events.length === 1 ? events[0].id : '');
    setAssignRoleId(roles.length === 1 ? roles[0].id : '');
    setAssignStatus('assigned');
    setAssignNotes('');
    setShowAssignModal(true);
  };

  if (rolesLoading) return <LoadingScreen message="Loading..." />;

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100 }}
    >
      <HeaderBack title="Volunteer Management" onBack={() => navigation.goBack()} />

      <View style={{ flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.lg }}>
        <StatsCard title="Tasks" value={roles.length} color={COLORS.purple} />
        <StatsCard title="Assigned" value={assignments.length} color={COLORS.primary} />
        <StatsCard title="Volunteers" value={volunteerMembers.length} color={COLORS.roleVolunteer} />
      </View>

      <TabBar
        tabs={[
          { key: 'tasklist', label: 'Task List' },
          { key: 'assigned', label: 'Assigned' },
          { key: 'volunteers', label: 'All Vols' },
        ]}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />

      {/* ══════════════ TASK LIST TAB — the Pre-Made Task List ══════════════ */}
      {activeTab === 'tasklist' && (
        <View>
          <Text style={{ color: COLORS.textMuted, fontSize: 12, marginBottom: SPACING.md }}>
            These are the reusable tasks volunteers get assigned to for each event (e.g. Door, Bar, Setup).
          </Text>
          <Button title="+ Add Task" onPress={() => { setEditingRole(null); setRoleForm({ name: '', description: '', responsibilities: '' }); setShowRoleForm(true); }} style={{ marginBottom: SPACING.lg }} />
          {roles.length === 0 ? (
            <Card style={{ padding: SPACING.xl, alignItems: 'center' }}>
              <Icon name="happy" size={48} color={COLORS.textSecondary} />
              <Text style={{ color: COLORS.white, fontSize: 16, marginTop: SPACING.md }}>No tasks defined yet</Text>
            </Card>
          ) : (
            roles.map((role: any) => {
              const assignedCount = assignments.filter((a: any) => a.role_id === role.id).length;
              return (
                <Card key={role.id} style={{ marginBottom: SPACING.md, padding: SPACING.md }}>
                  <TouchableOpacity onPress={() => { setEditingRole(role); setRoleForm({ name: role.name || '', description: role.description || '', responsibilities: role.responsibilities || '' }); setShowRoleForm(true); }} activeOpacity={0.7}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: COLORS.white, fontSize: 17, fontWeight: 'bold' }}>{role.name}</Text>
                        {role.description && <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginTop: 2 }}>{role.description}</Text>}
                        {role.responsibilities && <Text style={{ color: COLORS.textMuted, fontSize: 12, marginTop: 2 }}>Duties: {role.responsibilities}</Text>}
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm }}>
                        <Badge color={COLORS.blue}>{assignedCount} assigned</Badge>
                        <TouchableOpacity onPress={() => Alert.alert('Delete Task', `Remove "${role.name}"?`, [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Delete', style: 'destructive', onPress: () => deleteRoleMutation.mutate(role.id) },
                        ])}>
                          <Icon name="delete" size={16} color={COLORS.error} />
                        </TouchableOpacity>
                      </View>
                    </View>
                  </TouchableOpacity>
                </Card>
              );
            })
          )}
        </View>
      )}

      {/* ══════════════ ASSIGNED TAB — grouped by event ══════════════ */}
      {activeTab === 'assigned' && (
        <View>
          {assignments.length === 0 ? (
            <Card style={{ padding: SPACING.xl, alignItems: 'center' }}>
              <Icon name="people" size={48} color={COLORS.textSecondary} />
              <Text style={{ color: COLORS.white, fontSize: 16, marginTop: SPACING.md }}>No assignments yet</Text>
              <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginTop: SPACING.sm, textAlign: 'center' }}>
                Go to All Vols and tap + on a volunteer to assign them a task for an event.
              </Text>
            </Card>
          ) : (
            events
              .filter((e: any) => assignments.some((a: any) => a.event_id === e.id))
              .map((event: any) => {
                const eventAssignments = assignments.filter((a: any) => a.event_id === event.id);
                return (
                  <View key={event.id} style={{ marginBottom: SPACING.lg }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: SPACING.sm }}>
                      <Text style={{ color: COLORS.white, fontSize: 15, fontWeight: 'bold', flex: 1 }}>{event.title}</Text>
                      {event.date && isValid(new Date(event.date)) && (
                        <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>{format(new Date(event.date), 'MMM d, yyyy')}</Text>
                      )}
                    </View>
                    {eventAssignments.map((a: any) => {
                      const member = memberMap[a.volunteer_id];
                      return (
                        <View key={a.id} style={{ marginBottom: SPACING.sm }}>
                          {a.role_name && (
                            <Badge color={COLORS.purple} style={{ marginBottom: 4 }}>{a.role_name}</Badge>
                          )}
                          {member ? (
                            <VolunteerMemberCard member={member} assignmentStatus={a.status} />
                          ) : (
                            <Card style={{ padding: SPACING.md }}>
                              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                <Text style={{ color: COLORS.textMuted, fontSize: 13 }}>ID: {a.volunteer_id}</Text>
                                <Badge color={STATUS_COLORS[a.status] || COLORS.gray}>{a.status}</Badge>
                              </View>
                            </Card>
                          )}
                        </View>
                      );
                    })}
                  </View>
                );
              })
          )}
          {/* Assignments whose event no longer exists / has no event_id */}
          {assignments.filter((a: any) => !a.event_id || !eventMap[a.event_id]).length > 0 && (
            <View style={{ marginBottom: SPACING.lg }}>
              <Text style={{ color: COLORS.textMuted, fontSize: 13, fontWeight: 'bold', marginBottom: SPACING.sm }}>No Event</Text>
              {assignments.filter((a: any) => !a.event_id || !eventMap[a.event_id]).map((a: any) => {
                const member = memberMap[a.volunteer_id];
                return member ? (
                  <VolunteerMemberCard key={a.id} member={member} assignmentStatus={a.status} />
                ) : null;
              })}
            </View>
          )}
        </View>
      )}

      {/* ══════════════ ALL VOLS TAB ══════════════ */}
      {activeTab === 'volunteers' && (
        <View>
          <View style={{ flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md }}>
            <View style={{ flex: 1 }}>
              <SearchBar value={volSearch} onChangeText={setVolSearch} placeholder="Search volunteers..." />
            </View>
            <TouchableOpacity
              onPress={() => { setAddVolSearch(''); setShowAddFromMembersModal(true); }}
              style={{
                paddingHorizontal: SPACING.md,
                height: 44,
                borderRadius: RADIUS.md,
                backgroundColor: COLORS.success + '20',
                borderWidth: 1,
                borderColor: COLORS.success + '60',
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                gap: 6,
              }}
            >
              <Icon name="person-add" size={16} color={COLORS.success} />
              <Text style={{ color: COLORS.success, fontSize: 13, fontWeight: '600' }}>Add</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: SPACING.md }}>
            {VOL_FILTERS.map((f) => (
              <TouchableOpacity key={f} onPress={() => setVolFilter(f)} style={{
                paddingHorizontal: 12, paddingVertical: 6,
                borderRadius: RADIUS.full,
                backgroundColor: volFilter === f ? COLORS.primary : COLORS.cardBg,
                borderWidth: 1,
                borderColor: volFilter === f ? COLORS.primary : COLORS.cardBorder,
                marginRight: 8,
              }}>
                <Text style={{ color: COLORS.white, fontSize: 12, fontWeight: volFilter === f ? '600' : '400' }}>{f}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <Text style={{ color: COLORS.textSecondary, fontSize: 12, marginBottom: SPACING.md }}>
            {filteredVolunteers.length} volunteer{filteredVolunteers.length !== 1 ? 's' : ''}
          </Text>
          {filteredVolunteers.length === 0 ? (
            <Card style={{ padding: SPACING.xl, alignItems: 'center' }}>
              <Icon name="person" size={48} color={COLORS.textSecondary} />
              <Text style={{ color: COLORS.white, fontSize: 16, marginTop: SPACING.md }}>No volunteers yet</Text>
              <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginTop: SPACING.sm, textAlign: 'center' }}>
                Tap "Add" to add a member as a volunteer
              </Text>
            </Card>
          ) : (
            filteredVolunteers.map((member: any) => (
              <VolunteerMemberCard
                key={member.id}
                member={member}
                onAssign={() => openAssignModal(member)}
                onViewProfile={() => navigation.navigate('MemberProfile', { member })}
              />
            ))
          )}
        </View>
      )}

      {/* ══════════════ TASK MODAL (Pre-Made Task List — add/edit) ══════════════ */}
      <Modal visible={showRoleForm} animationType="slide" transparent>
        <KeyboardModalOverlay style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', padding: SPACING.lg }}>
          <Card style={{ padding: SPACING.xl }}>
            <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold', marginBottom: SPACING.lg }}>
              {editingRole ? 'Edit Task' : 'Add Task'}
            </Text>
            <Input label="Task Name *" value={roleForm.name} onChangeText={(v: string) => setRoleForm({ ...roleForm, name: v })} placeholder="e.g. Door/Check-In" />
            <Input label="Description" value={roleForm.description} onChangeText={(v: string) => setRoleForm({ ...roleForm, description: v })} style={{ marginTop: SPACING.md }} />
            <Input label="Responsibilities" value={roleForm.responsibilities} onChangeText={(v: string) => setRoleForm({ ...roleForm, responsibilities: v })} multiline style={{ marginTop: SPACING.md }} />
            <View style={{ flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.xl }}>
              <Button title="Cancel" variant="outline" onPress={() => { setShowRoleForm(false); setEditingRole(null); }} style={{ flex: 1 }} />
              <Button title={editingRole ? 'Update' : 'Create'} onPress={() => {
                if (!roleForm.name.trim()) { Alert.alert('Error', 'Task name required'); return; }
                saveRoleMutation.mutate(roleForm);
              }} loading={saveRoleMutation.isPending} style={{ flex: 1 }} />
            </View>
          </Card>
        </KeyboardModalOverlay>
      </Modal>

      {/* ══════════════ ASSIGN MODAL — Select Event > Select Task > Assign ══════════════ */}
      <Modal visible={showAssignModal} animationType="slide" transparent>
        <KeyboardModalOverlay style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'flex-end' }}>
          <View style={{
            backgroundColor: COLORS.background,
            borderTopLeftRadius: RADIUS.xl,
            borderTopRightRadius: RADIUS.xl,
            maxHeight: '85%',
          }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: SPACING.lg, borderBottomWidth: 1, borderBottomColor: COLORS.cardBorder }}>
              <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold' }}>Assign Task</Text>
              <TouchableOpacity onPress={() => setShowAssignModal(false)}>
                <Icon name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 40 }}>
              {assignMember && (
                <View style={{ backgroundColor: COLORS.cardBg, borderRadius: RADIUS.md, padding: SPACING.md, marginBottom: SPACING.lg, borderWidth: 1, borderColor: COLORS.cardBorder }}>
                  <Text style={{ color: COLORS.white, fontWeight: '600' }}>{assignMember.name}</Text>
                  {assignMember.email && <Text style={{ color: COLORS.textSecondary, fontSize: 12, marginTop: 2 }}>{assignMember.email}</Text>}
                </View>
              )}

              <Text style={{ color: COLORS.textSecondary, fontSize: 12, fontWeight: '600', marginBottom: SPACING.sm }}>1. Select Event *</Text>
              {events.length === 0 ? (
                <Text style={{ color: COLORS.textMuted, fontSize: 13 }}>No upcoming events found</Text>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: SPACING.lg }}>
                  {events.map((e: any) => (
                    <TouchableOpacity key={e.id} onPress={() => setAssignEventId(e.id)} style={{
                      paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
                      borderRadius: RADIUS.full,
                      backgroundColor: assignEventId === e.id ? COLORS.blue + '30' : COLORS.cardBg,
                      borderWidth: 1,
                      borderColor: assignEventId === e.id ? COLORS.blue : COLORS.cardBorder,
                      marginRight: SPACING.sm,
                    }}>
                      <Text style={{ color: COLORS.white, fontSize: 12, fontWeight: assignEventId === e.id ? '600' : '400' }}>{e.title}</Text>
                      {e.date && isValid(new Date(e.date)) && (
                        <Text style={{ color: COLORS.textMuted, fontSize: 10 }}>{format(new Date(e.date), 'MMM d')}</Text>
                      )}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}

              <Text style={{ color: COLORS.textSecondary, fontSize: 12, fontWeight: '600', marginBottom: SPACING.sm }}>2. Select Task *</Text>
              {roles.length === 0 ? (
                <Text style={{ color: COLORS.textMuted, fontSize: 13 }}>No tasks defined — add one in the Task List tab first</Text>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: SPACING.lg }}>
                  {roles.map((r: any) => (
                    <TouchableOpacity key={r.id} onPress={() => setAssignRoleId(r.id)} style={{
                      paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm,
                      borderRadius: RADIUS.full,
                      backgroundColor: assignRoleId === r.id ? COLORS.purple + '30' : COLORS.cardBg,
                      borderWidth: 1,
                      borderColor: assignRoleId === r.id ? COLORS.purple : COLORS.cardBorder,
                      marginRight: SPACING.sm,
                    }}>
                      <Text style={{ color: COLORS.white, fontSize: 12, fontWeight: assignRoleId === r.id ? '600' : '400' }}>{r.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}

              <ChipSelector
                label="3. Status"
                options={ASSIGNMENT_STATUSES}
                selected={assignStatus}
                onSelect={setAssignStatus}
                colorMap={STATUS_COLORS}
                getLabel={(s) => s.replace('_', ' ')}
              />

              <Input
                label="Notes"
                value={assignNotes}
                onChangeText={setAssignNotes}
                placeholder="Optional notes…"
                multiline
                style={{ marginTop: SPACING.md }}
              />

              <View style={{ flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.xl }}>
                <Button title="Cancel" variant="outline" onPress={() => setShowAssignModal(false)} style={{ flex: 1 }} />
                <Button title="Assign" onPress={() => {
                  if (!assignEventId) { Alert.alert('Error', 'Please select an event'); return; }
                  if (!assignRoleId) { Alert.alert('Error', 'Please select a task'); return; }
                  if (!assignMember?.id) { Alert.alert('Error', 'No member selected'); return; }
                  saveAssignMutation.mutate({
                    event_id: assignEventId,
                    role_id: assignRoleId,
                    role_name: roleName(assignRoleId),
                    volunteer_id: assignMember.id,
                    // Best-effort mirror of the member's linked auth user — see
                    // migration 019, which added this nullable column to satisfy
                    // an untracked DB trigger that otherwise threw
                    // "record 'new' has no field 'user_id'".
                    user_id: assignMember.user_id || null,
                    status: assignStatus,
                    notes: assignNotes.trim() || null,
                  });
                }} loading={saveAssignMutation.isPending} style={{ flex: 1 }} />
              </View>
            </ScrollView>
          </View>
        </KeyboardModalOverlay>
      </Modal>

      {/* ══════════════ ADD FROM MEMBERS MODAL ══════════════ */}
      <Modal visible={showAddFromMembersModal} animationType="slide" transparent>
        <KeyboardModalOverlay style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'flex-end' }}>
          <View
            onStartShouldSetResponder={() => true}
            style={{
              backgroundColor: COLORS.background,
              borderTopLeftRadius: RADIUS.xl,
              borderTopRightRadius: RADIUS.xl,
              maxHeight: '85%',
              flex: 1,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: SPACING.lg, borderBottomWidth: 1, borderBottomColor: COLORS.cardBorder }}>
              <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold' }}>Add Volunteer from Members</Text>
              <TouchableOpacity onPress={() => setShowAddFromMembersModal(false)}>
                <Icon name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>
            <View style={{ padding: SPACING.lg, paddingBottom: 0 }}>
              <SearchBar value={addVolSearch} onChangeText={setAddVolSearch} placeholder="Search members..." />
              <Text style={{ color: COLORS.textMuted, fontSize: 12, marginTop: SPACING.sm }}>
                Tap + to add a member as a volunteer. Their profile will be updated.
              </Text>
            </View>
            <ScrollView style={{ flex: 1 }} bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: SPACING.lg }}>
              {allMembers
                .filter((m: any) => {
                  const roles: string[] = Array.isArray(m.roles) ? m.roles : [m.role || 'member'];
                  const alreadyVol = roles.includes('volunteer');
                  const matchesSearch = !addVolSearch ||
                    (m.name || '').toLowerCase().includes(addVolSearch.toLowerCase()) ||
                    (m.email || '').toLowerCase().includes(addVolSearch.toLowerCase()) ||
                    (m.phone || '').includes(addVolSearch);
                  return !alreadyVol && matchesSearch;
                })
                .map((member: any) => {
                  const memberRoles: string[] = Array.isArray(member.roles) ? member.roles : [member.role || 'member'];
                  return (
                    <Card key={member.id} style={{ marginBottom: SPACING.md, padding: SPACING.md }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View style={{ flex: 1, marginRight: SPACING.sm }}>
                          <Text style={{ color: COLORS.white, fontSize: 15, fontWeight: 'bold' }}>
                            {member.name || member.full_name || 'Unknown'}
                          </Text>
                          {member.email ? (
                            <Text style={{ color: COLORS.textSecondary, fontSize: 12, marginTop: 2 }}>{member.email}</Text>
                          ) : null}
                          <View style={{ flexDirection: 'row', gap: SPACING.xs, marginTop: SPACING.xs, flexWrap: 'wrap' }}>
                            {memberRoles.map((role: string) => (
                              <Badge key={role} color={MEMBER_ROLE_COLORS[role] || COLORS.gray}>{role}</Badge>
                            ))}
                          </View>
                        </View>
                        <TouchableOpacity
                          onPress={() => {
                            addVolunteerMutation.mutate(member);
                            setShowAddFromMembersModal(false);
                          }}
                          style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.success + '25', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.success + '60' }}
                        >
                          <Icon name="person-add" size={18} color={COLORS.success} />
                        </TouchableOpacity>
                      </View>
                    </Card>
                  );
                })}
              {allMembers.filter((m: any) => {
                const roles: string[] = Array.isArray(m.roles) ? m.roles : [m.role || 'member'];
                return !roles.includes('volunteer');
              }).length === 0 && (
                <View style={{ alignItems: 'center', paddingVertical: SPACING.xl }}>
                  <Icon name="checkmark-circle" size={48} color={COLORS.success} />
                  <Text style={{ color: COLORS.white, fontSize: 15, fontWeight: '600', marginTop: SPACING.md }}>All members are volunteers!</Text>
                </View>
              )}
            </ScrollView>
          </View>
        </KeyboardModalOverlay>
      </Modal>
    </ScrollView>
  );
}

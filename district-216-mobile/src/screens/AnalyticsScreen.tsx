import React, { useMemo } from 'react';
import { View, Text, ScrollView, RefreshControl, TouchableOpacity } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../api/supabase';
import { useAuth } from '../lib/AuthContext';
import { COLORS, SPACING, RADIUS } from '../lib/theme';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { HeaderBack } from '../components/ui/Common';
import { Icon } from '../components/ui/Icon';

const REFETCH = 60_000;

const TIER_LABELS: Record<string, string> = {
  online: 'Online',
  tdh: 'TDH',
  marquee: 'Marquee',
  business: 'Business',
  unknown: 'Unknown',
};

function StatTile({
  icon,
  label,
  value,
  color,
  sublabel,
  onPress,
}: {
  icon: string;
  label: string;
  value: string | number;
  color: string;
  sublabel?: string;
  onPress?: () => void;
}) {
  // Two-up grid: each tile takes just under half the row so two fit per line
  // with a small gap (parent uses gap: SPACING.sm). Using a fixed width avoids
  // RN's flex:1 + flexWrap glitch that caused tiles to collapse and overlap
  // the next section.
  const tileStyle = { width: '48%' as const, marginBottom: SPACING.sm };
  const Inner = (
    <Card style={{ padding: SPACING.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.xs }}>
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 14,
            backgroundColor: color + '25',
            alignItems: 'center',
            justifyContent: 'center',
            marginRight: SPACING.sm,
          }}
        >
          <Icon name={icon} size={14} color={color} />
        </View>
        <Text style={{ color: COLORS.textSecondary, fontSize: 11, flex: 1 }} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text style={{ color: COLORS.white, fontSize: 22, fontWeight: 'bold' }} numberOfLines={1}>
        {value}
      </Text>
      {sublabel ? (
        <Text style={{ color: COLORS.textMuted, fontSize: 10, marginTop: 2 }} numberOfLines={1}>
          {sublabel}
        </Text>
      ) : null}
    </Card>
  );
  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.7} onPress={onPress} style={tileStyle}>
        {Inner}
      </TouchableOpacity>
    );
  }
  return <View style={tileStyle}>{Inner}</View>;
}

function SectionHeader({ icon, title, color }: { icon: string; title: string; color: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: SPACING.lg, marginBottom: SPACING.sm }}>
      <Icon name={icon} size={16} color={color} style={{ marginRight: SPACING.xs }} />
      <Text style={{ color: COLORS.white, fontSize: 14, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 }}>
        {title}
      </Text>
    </View>
  );
}

/**
 * Analytics content — extracted so it can be embedded directly inside the
 * Admin Dashboard (AdminScreen) instead of living behind its own nav link.
 * `AnalyticsScreen` below is a thin full-page wrapper around this for the
 * main-menu "Analytics" entry; the content itself is identical either way.
 */
export function AnalyticsPanel({ navigation }: any) {
  const { user } = useAuth();
  const isStaff = user && (user.role === 'admin' || user.role === 'manager');

  const integrationHealthQ = useQuery({
    queryKey: ['mobile-analytics-integration-health'],
    queryFn: async () => {
      const { data, error } = await supabase.from('integration_health').select('*');
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  const recentSyncsQ = useQuery({
    queryKey: ['mobile-analytics-recent-syncs'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sync_logs')
        .select('*')
        .order('started_at', { ascending: false })
        .limit(10);
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  const membershipQ = useQuery({
    queryKey: ['mobile-analytics-membership'],
    queryFn: async () => {
      const { data, error } = await supabase.from('membership_summary').select('*');
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  const revenueQ = useQuery({
    queryKey: ['mobile-analytics-revenue'],
    queryFn: async () => {
      const { data, error } = await supabase.from('subscription_revenue').select('*');
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  const compsQ = useQuery({
    queryKey: ['mobile-analytics-comps'],
    queryFn: async () => {
      const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from('comps_history')
        .select('*')
        .gte('created_date', cutoff)
        .order('created_date', { ascending: false })
        .limit(500);
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  const guestsQ = useQuery({
    queryKey: ['mobile-analytics-guests'],
    queryFn: async () => {
      const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from('guests_history')
        .select('*')
        .gte('created_date', cutoff)
        .order('created_date', { ascending: false })
        .limit(500);
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  const volunteerQ = useQuery({
    queryKey: ['mobile-analytics-volunteers'],
    queryFn: async () => {
      const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from('volunteer_summary')
        .select('*')
        .gte('event_date', cutoff)
        .order('event_date', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  // Derivations
  const integrationHealth = integrationHealthQ.data || [];
  const recentSyncs = recentSyncsQ.data || [];
  const membershipRows = membershipQ.data || [];
  const revenueRows = revenueQ.data || [];
  const compsRows = compsQ.data || [];
  const guestsRows = guestsQ.data || [];
  const volunteerRows = volunteerQ.data || [];

  const syncStats = useMemo(() => {
    const failingNow = integrationHealth.filter((s: any) => {
      if (!s.last_failure_at) return false;
      if (!s.last_success_at) return true;
      return new Date(s.last_failure_at) > new Date(s.last_success_at);
    }).length;
    const totalRuns = integrationHealth.reduce((sum: number, s: any) => sum + (Number(s.total_count_30d) || 0), 0);
    const totalFailures = integrationHealth.reduce(
      (sum: number, s: any) => sum + (Number(s.failure_count_30d) || 0) + (Number(s.partial_count_30d) || 0),
      0,
    );
    return { failingNow, totalRuns, totalFailures, sources: integrationHealth.length };
  }, [integrationHealth]);

  const totalActiveMembers = membershipRows.reduce((s: number, r: any) => s + (Number(r.member_count) || 0), 0);
  const totalActiveSubs = membershipRows.reduce((s: number, r: any) => s + (Number(r.active_subscribers) || 0), 0);
  const monthlyRecurring = revenueRows.reduce((s: number, r: any) => s + (Number(r.monthly_revenue) || 0), 0);

  const adminComps = compsRows.filter((c: any) => c.sponsor_label === 'admin (no sponsor)').length;
  const checkedInComps = compsRows.filter((c: any) => c.status === 'checked_in').length;

  const volunteerTotals = volunteerRows.reduce(
    (acc: any, r: any) => {
      acc.shifts += Number(r.shift_count) || 0;
      acc.positions += Number(r.positions_total) || 0;
      acc.filled += Number(r.positions_filled) || 0;
      acc.completed += Number(r.assignments_completed) || 0;
      acc.noShow += Number(r.assignments_no_show) || 0;
      return acc;
    },
    { shifts: 0, positions: 0, filled: 0, completed: 0, noShow: 0 },
  );
  const fillRatePct = volunteerTotals.positions > 0 ? Math.round((volunteerTotals.filled / volunteerTotals.positions) * 100) : 0;

  const refreshing =
    integrationHealthQ.isFetching ||
    recentSyncsQ.isFetching ||
    membershipQ.isFetching ||
    revenueQ.isFetching ||
    compsQ.isFetching ||
    guestsQ.isFetching ||
    volunteerQ.isFetching;

  const onRefresh = () => {
    integrationHealthQ.refetch();
    recentSyncsQ.refetch();
    membershipQ.refetch();
    revenueQ.refetch();
    compsQ.refetch();
    guestsQ.refetch();
    volunteerQ.refetch();
  };

  if (!isStaff) {
    return (
      <Card style={{ padding: SPACING.lg }}>
        <Text style={{ color: COLORS.white }}>Staff access required.</Text>
      </Card>
    );
  }

  return (
    <View>
      <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginBottom: SPACING.md }}>
        Live KPIs · auto-refresh every 60s
      </Text>

      {/* ─── Sync Health ─── */}
      <SectionHeader icon="pulse" title="Sync Health" color={COLORS.primaryLight} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <StatTile
          icon={syncStats.failingNow > 0 ? 'warning' : 'checkmark-circle'}
          label="Sources failing"
          value={syncStats.failingNow}
          color={syncStats.failingNow > 0 ? COLORS.error : COLORS.success}
          sublabel={syncStats.failingNow > 0 ? 'needs attention' : 'all green'}
        />
        <StatTile
          icon="sync"
          label="Sync runs (30d)"
          value={syncStats.totalRuns}
          color={COLORS.cyan}
          onPress={() => navigation.navigate('StaffSync')}
        />
        <StatTile
          icon="alert-circle"
          label="Failures (30d)"
          value={syncStats.totalFailures}
          color={syncStats.totalFailures > 0 ? COLORS.warning : COLORS.gray}
        />
        <StatTile icon="git-branch" label="Sources" value={syncStats.sources} color={COLORS.primary} />
      </View>

      <Card style={{ padding: SPACING.md, marginTop: SPACING.sm }}>
        <Text style={{ color: COLORS.textSecondary, fontSize: 11, marginBottom: SPACING.sm, textTransform: 'uppercase' }}>
          Integrations
        </Text>
        {integrationHealth.length === 0 ? (
          <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>No syncs logged yet.</Text>
        ) : (
          integrationHealth.map((s: any) => {
            const ok =
              !s.last_failure_at ||
              (s.last_success_at && new Date(s.last_success_at) >= new Date(s.last_failure_at));
            return (
              <View
                key={s.source}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: SPACING.xs,
                  borderBottomWidth: 1,
                  borderBottomColor: 'rgba(255,255,255,0.05)',
                }}
              >
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: ok ? COLORS.success : COLORS.error,
                    marginRight: SPACING.sm,
                  }}
                />
                <Text style={{ color: COLORS.white, fontSize: 13, fontWeight: '600', flex: 1, textTransform: 'capitalize' }}>
                  {s.source}
                </Text>
                <Text style={{ color: COLORS.textMuted, fontSize: 11 }}>
                  {s.success_count_30d || 0}/{s.total_count_30d || 0}
                </Text>
              </View>
            );
          })
        )}
      </Card>

      <Card style={{ padding: SPACING.md, marginTop: SPACING.sm }}>
        <Text style={{ color: COLORS.textSecondary, fontSize: 11, marginBottom: SPACING.sm, textTransform: 'uppercase' }}>
          Recent runs
        </Text>
        {recentSyncs.length === 0 ? (
          <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>No runs logged yet.</Text>
        ) : (
          recentSyncs.slice(0, 8).map((s: any) => {
            const statusColor =
              s.status === 'success' ? COLORS.success : s.status === 'partial' ? COLORS.warning : COLORS.error;
            return (
              <View
                key={s.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 6,
                  borderBottomWidth: 1,
                  borderBottomColor: 'rgba(255,255,255,0.04)',
                }}
              >
                <View
                  style={{
                    paddingHorizontal: 6,
                    paddingVertical: 2,
                    borderRadius: 4,
                    backgroundColor: statusColor + '25',
                    marginRight: SPACING.sm,
                    minWidth: 60,
                  }}
                >
                  <Text style={{ color: statusColor, fontSize: 10, textAlign: 'center' }}>{s.status}</Text>
                </View>
                <Text style={{ color: COLORS.white, fontSize: 12, fontWeight: '500', flex: 1, textTransform: 'capitalize' }}>
                  {s.source}
                </Text>
                <Text style={{ color: COLORS.textMuted, fontSize: 10 }}>
                  {new Date(s.started_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                </Text>
              </View>
            );
          })
        )}
      </Card>

      {/* ─── Comps & Guests ─── */}
      <SectionHeader icon="gift" title="Comps & Guests (30d)" color={COLORS.purple} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <StatTile icon="people" label="Guests" value={guestsRows.length} color={COLORS.purple} />
        <StatTile icon="ticket" label="Comps" value={compsRows.length} color={COLORS.warning} />
        <StatTile icon="checkmark-circle" label="Comps checked-in" value={checkedInComps} color={COLORS.success} />
        <StatTile
          icon="ribbon"
          label="Admin standalone"
          value={adminComps}
          color={COLORS.error}
          sublabel="no sponsor"
        />
      </View>

      {/* ─── Membership & Revenue ─── */}
      <SectionHeader icon="trophy" title="Membership & Revenue" color={COLORS.warning} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <StatTile
          icon="people"
          label="Active members"
          value={totalActiveMembers}
          color={COLORS.primaryLight}
          onPress={() => navigation.navigate('MainTabs', { screen: 'Members' })}
        />
        <StatTile icon="checkmark-circle" label="Active subs" value={totalActiveSubs} color={COLORS.success} />
        <StatTile
          icon="cash"
          label="MRR"
          value={`$${Math.round(monthlyRecurring).toLocaleString()}`}
          color={COLORS.warning}
          sublabel="estimated"
        />
        <StatTile
          icon="trending-up"
          label="ARR"
          value={`$${Math.round(monthlyRecurring * 12).toLocaleString()}`}
          color={COLORS.cyan}
        />
      </View>

      <Card style={{ padding: SPACING.md, marginTop: SPACING.sm }}>
        <Text style={{ color: COLORS.textSecondary, fontSize: 11, marginBottom: SPACING.sm, textTransform: 'uppercase' }}>
          Members by tier
        </Text>
        {membershipRows.length === 0 ? (
          <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>No membership data.</Text>
        ) : (
          membershipRows.map((r: any) => (
            <View
              key={r.tier}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: SPACING.xs,
                borderBottomWidth: 1,
                borderBottomColor: 'rgba(255,255,255,0.04)',
              }}
            >
              <Text style={{ color: COLORS.white, fontSize: 13, fontWeight: '600', flex: 1 }}>
                {TIER_LABELS[r.tier] || r.tier}
              </Text>
              <Text style={{ color: COLORS.textSecondary, fontSize: 12, marginRight: SPACING.md }}>
                {r.member_count} members
              </Text>
              <Badge color={COLORS.success}>{r.active_subscribers} subs</Badge>
            </View>
          ))
        )}
      </Card>

      {/* ─── Volunteers ─── */}
      <SectionHeader icon="hand-left" title="Volunteers (30d)" color={COLORS.success} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        <StatTile
          icon="time"
          label="Shifts"
          value={volunteerTotals.shifts}
          color={COLORS.cyan}
          onPress={() => navigation.navigate('StaffVolunteerManagement')}
        />
        <StatTile
          icon="speedometer"
          label="Fill rate"
          value={`${fillRatePct}%`}
          color={fillRatePct >= 80 ? COLORS.success : fillRatePct >= 50 ? COLORS.warning : COLORS.error}
          sublabel={`${volunteerTotals.filled}/${volunteerTotals.positions}`}
        />
        <StatTile icon="checkmark-done" label="Completed" value={volunteerTotals.completed} color={COLORS.success} />
        <StatTile
          icon="alert-circle"
          label="No-shows"
          value={volunteerTotals.noShow}
          color={volunteerTotals.noShow > 0 ? COLORS.error : COLORS.gray}
        />
      </View>

      <View style={{ height: SPACING.xl }} />
    </View>
  );
}

/** Full-page wrapper for the main-menu "Analytics" entry point. */
export default function AnalyticsScreen({ navigation }: any) {
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100 }}
    >
      <HeaderBack title="Analytics" onBack={() => navigation.goBack()} />
      <AnalyticsPanel navigation={navigation} />
    </ScrollView>
  );
}

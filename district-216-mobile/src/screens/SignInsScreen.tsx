import React, { useState, useMemo } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  RefreshControl, SectionList,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../api/supabase';
import { useAuth } from '../lib/AuthContext';
import { COLORS, SPACING, RADIUS } from '../lib/theme';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { HeaderBack, SearchBar } from '../components/ui/Common';
import { Icon } from '../components/ui/Icon';
import { format, subDays, isToday, isThisWeek } from 'date-fns';

type SignInType = 'member' | 'member_guest' | 'volunteer' | 'comp' | 'vendor' | 'eventbrite' | 'walk_in';
type SourceType = 'manual' | 'qr_scan' | 'staff' | 'mobile_app' | 'eventbrite' | 'humanitix';
type DateRange = 'all' | 'today' | 'week' | '30d';
type GroupBy = 'event' | 'person';

const TYPE_CONFIG: Record<string, { label: string; color: string; textColor?: string }> = {
  member:       { label: 'Member',     color: COLORS.blue + '35',    textColor: COLORS.blue },
  member_guest: { label: 'Guest',      color: COLORS.purple + '35',  textColor: COLORS.purple },
  volunteer:    { label: 'Volunteer',  color: COLORS.success + '35', textColor: COLORS.success },
  comp:         { label: 'Comp',       color: COLORS.warning + '35', textColor: COLORS.warning },
  vendor:       { label: 'Vendor',     color: COLORS.cyan + '35',    textColor: COLORS.cyan },
  eventbrite:   { label: 'Eventbrite', color: COLORS.orange + '35',  textColor: COLORS.orange },
  walk_in:      { label: 'Walk-in',    color: COLORS.gray + '35',    textColor: COLORS.gray },
};

const DATE_RANGE_FILTERS: { key: DateRange; label: string }[] = [
  { key: 'all', label: 'All time' },
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
  { key: '30d', label: 'Last 30d' },
];

const TYPE_FILTERS: { key: string; label: string }[] = [
  { key: 'all', label: 'All types' },
  { key: 'member', label: 'Member' },
  { key: 'member_guest', label: 'Guest' },
  { key: 'volunteer', label: 'Volunteer' },
  { key: 'comp', label: 'Comp' },
  { key: 'vendor', label: 'Vendor' },
  { key: 'walk_in', label: 'Walk-in' },
];

const GROUP_BY_OPTIONS: { key: GroupBy; label: string; icon: string }[] = [
  { key: 'event', label: 'By Event', icon: 'calendar' },
  { key: 'person', label: 'By Person', icon: 'person' },
];

function initials(name: string) {
  return (name || '?')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function SignInsScreen({ navigation }: any) {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [dateRange, setDateRange] = useState<DateRange>('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [groupBy, setGroupBy] = useState<GroupBy>('event');

  const { data: signIns = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['sign-ins-list'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sign_ins')
        .select('*')
        .order('checked_in_at', { ascending: false })
        .limit(500);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
    staleTime: 30_000,
  });

  const filtered = useMemo(() => {
    const now = new Date();
    return signIns.filter((s: any) => {
      const checkedAt = new Date(s.checked_in_at);

      if (dateRange === 'today' && !isToday(checkedAt)) return false;
      if (dateRange === 'week' && !isThisWeek(checkedAt)) return false;
      if (dateRange === '30d' && checkedAt < subDays(now, 30)) return false;

      if (typeFilter !== 'all' && s.sign_in_type !== typeFilter) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = (s.name || '').toLowerCase().includes(q);
        const matchesEmail = (s.email || '').toLowerCase().includes(q);
        if (!matchesName && !matchesEmail) return false;
      }

      return true;
    });
  }, [signIns, dateRange, typeFilter, searchQuery]);

  // Group by event or person
  const sections = useMemo(() => {
    if (groupBy === 'person') {
      const groups = new Map<string, { personKey: string; personLabel: string; data: any[] }>();
      for (const s of filtered) {
        const key = s.email || s.name || 'unknown';
        if (!groups.has(key)) {
          groups.set(key, {
            personKey: key,
            personLabel: s.name || s.email || 'Unknown',
            data: [],
          });
        }
        groups.get(key)!.data.push(s);
      }
      return Array.from(groups.values())
        .sort((a, b) => b.data.length - a.data.length)
        .map((g) => ({ title: g.personLabel, key: g.personKey, data: g.data }));
    }

    // Group by event_id (null → "No Event")
    const groups = new Map<string, { eventId: string | null; eventLabel: string; data: any[] }>();
    for (const s of filtered) {
      const key = s.event_id ?? 'no-event';
      if (!groups.has(key)) {
        groups.set(key, {
          eventId: s.event_id,
          eventLabel: s.event_id ? (s.event_title || `Event ${s.event_id.slice(0, 8)}`) : 'No Event',
          data: [],
        });
      }
      groups.get(key)!.data.push(s);
    }
    return Array.from(groups.values()).map((g) => ({
      title: g.eventLabel,
      key: g.eventLabel,
      data: g.data,
    }));
  }, [filtered, groupBy]);

  const renderSignIn = ({ item }: { item: any }) => {
    const typeConfig = TYPE_CONFIG[item.sign_in_type] || { label: item.sign_in_type, color: COLORS.gray + '35', textColor: COLORS.gray };
    const isPerson = groupBy === 'person';
    const primaryLabel = isPerson
      ? (item.event_title || (item.event_id ? `Event ${item.event_id.slice(0, 8)}` : 'No Event'))
      : item.name;
    const secondaryLabel = isPerson
      ? format(new Date(item.checked_in_at), 'MMM d, h:mm a')
      : item.email;

    return (
      <View style={styles.row}>
        {!isPerson && (
          <View style={[styles.avatar, { backgroundColor: COLORS.primary + '30' }]}>
            <Text style={styles.avatarText}>{initials(item.name)}</Text>
          </View>
        )}
        <View style={styles.rowInfo}>
          <Text style={styles.rowName} numberOfLines={1}>{primaryLabel}</Text>
          {secondaryLabel ? (
            <Text style={styles.rowEmail} numberOfLines={1}>{secondaryLabel}</Text>
          ) : null}
        </View>
        <View style={styles.rowMeta}>
          <Badge color={typeConfig.color} textColor={typeConfig.textColor}>{typeConfig.label}</Badge>
          {!isPerson && (
            <Text style={styles.rowTime}>
              {format(new Date(item.checked_in_at), 'h:mm a')}
            </Text>
          )}
        </View>
      </View>
    );
  };

  const renderSectionHeader = ({ section }: { section: { title: string; data: any[] } }) => (
    <View style={styles.sectionHeader}>
      <Icon
        name={groupBy === 'person' ? 'person' : 'calendar'}
        size={12}
        color={COLORS.secondary}
        style={{ marginRight: 5 }}
      />
      <Text style={styles.sectionTitle}>{section.title}</Text>
      <Text style={styles.sectionCount}>{section.data.length}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 100 }}
        stickyHeaderIndices={[0]}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={COLORS.primary} />}
      >
        {/* Sticky header section */}
        <View style={{ backgroundColor: COLORS.background }}>
          <HeaderBack title="Check-Ins" onBack={() => navigation.goBack()} />

          {/* Summary row */}
          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryValue}>{filtered.length}</Text>
              <Text style={styles.summaryLabel}>Showing</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryValue}>{signIns.length}</Text>
              <Text style={styles.summaryLabel}>Total</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryValue}>
                {signIns.filter((s: any) => isToday(new Date(s.checked_in_at))).length}
              </Text>
              <Text style={styles.summaryLabel}>Today</Text>
            </View>
          </View>

          {/* Date range chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipRow}
            contentContainerStyle={{ paddingHorizontal: SPACING.lg }}
          >
            {DATE_RANGE_FILTERS.map((f) => (
              <TouchableOpacity
                key={f.key}
                onPress={() => setDateRange(f.key)}
                style={[styles.chip, dateRange === f.key && styles.chipActive]}
              >
                <Text style={[styles.chipLabel, dateRange === f.key && styles.chipLabelActive]}>{f.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Type filter chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={[styles.chipRow, { marginTop: 0 }]}
            contentContainerStyle={{ paddingHorizontal: SPACING.lg }}
          >
            {TYPE_FILTERS.map((f) => (
              <TouchableOpacity
                key={f.key}
                onPress={() => setTypeFilter(f.key)}
                style={[styles.chip, typeFilter === f.key && styles.chipActive]}
              >
                <Text style={[styles.chipLabel, typeFilter === f.key && styles.chipLabelActive]}>{f.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Search */}
          <View style={{ paddingHorizontal: SPACING.lg, paddingBottom: SPACING.xs }}>
            <SearchBar value={searchQuery} onChangeText={setSearchQuery} placeholder="Search by name or email..." />
          </View>

          {/* Group-by toggle */}
          <View style={styles.groupByRow}>
            <Text style={styles.groupByLabel}>Group by:</Text>
            {GROUP_BY_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.key}
                onPress={() => setGroupBy(opt.key)}
                style={[styles.groupByChip, groupBy === opt.key && styles.groupByChipActive]}
              >
                <Icon name={opt.icon} size={11} color={groupBy === opt.key ? COLORS.white : COLORS.textMuted} style={{ marginRight: 4 }} />
                <Text style={[styles.groupByChipLabel, groupBy === opt.key && styles.groupByChipLabelActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* List */}
        {isLoading ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>Loading...</Text>
          </View>
        ) : sections.length === 0 ? (
          <View style={styles.emptyState}>
            <Icon name="list" size={40} color={COLORS.textMuted} style={{ marginBottom: SPACING.sm }} />
            <Text style={styles.emptyText}>No sign-ins found</Text>
          </View>
        ) : (
          sections.map((section) => (
            <View key={section.title}>
              {renderSectionHeader({ section })}
              <Card style={{ marginHorizontal: SPACING.lg, marginBottom: SPACING.sm, padding: 0, overflow: 'hidden' }}>
                {section.data.map((item: any, i: number) => (
                  <View key={item.id} style={[i > 0 && styles.divider]}>
                    {renderSignIn({ item })}
                  </View>
                ))}
              </Card>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  summaryRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.lg,
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADIUS.md,
    padding: SPACING.sm,
    alignItems: 'center',
  },
  summaryValue: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: 'bold',
  },
  summaryLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  chipRow: {
    flexGrow: 0,
    paddingVertical: SPACING.xs,
    marginBottom: SPACING.xs,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    marginRight: 8,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipLabel: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  chipLabelActive: {
    color: COLORS.white,
    fontWeight: '600',
  },
  groupByRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
    gap: 8,
  },
  groupByLabel: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginRight: 4,
  },
  groupByChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  groupByChipActive: {
    backgroundColor: COLORS.secondary,
    borderColor: COLORS.secondary,
  },
  groupByChipLabel: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  groupByChipLabelActive: {
    color: COLORS.white,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xs,
  },
  sectionTitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    flex: 1,
  },
  sectionCount: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginLeft: SPACING.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    gap: SPACING.sm,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '700',
  },
  rowInfo: {
    flex: 1,
    minWidth: 0,
  },
  rowName: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '600',
  },
  rowEmail: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  rowMeta: {
    alignItems: 'flex-end',
    gap: 3,
    flexShrink: 0,
  },
  rowTime: {
    color: COLORS.textMuted,
    fontSize: 10,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.04)',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 15,
  },
});

import React from 'react';
import { View, Text, ScrollView, Alert } from 'react-native';
import { useMutation, useQueryClient, UseMutationResult } from '@tanstack/react-query';
import { supabase } from '../api/supabase';
import { useAuth } from '../lib/AuthContext';
import { COLORS, SPACING } from '../lib/theme';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { HeaderBack } from '../components/ui/Common';
import { Icon } from '../components/ui/Icon';

export default function StaffSyncScreen({ navigation }: any) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const showSyncResult = (title: string, result: any) => {
    const data = result?.data || result || {};
    if (data.error) {
      Alert.alert(`${title} Failed`, data.error);
      return;
    }
    const parts: string[] = [];
    if (data.message) parts.push(data.message);
    // Flat stats
    if (typeof data.synced === 'number') parts.push(`Synced: ${data.synced}`);
    if (typeof data.created === 'number') parts.push(`Created: ${data.created}`);
    if (typeof data.updated === 'number') parts.push(`Updated: ${data.updated}`);
    if (typeof data.events_processed === 'number') parts.push(`Events processed: ${data.events_processed}`);
    if (typeof data.events_imported === 'number') parts.push(`Events imported: ${data.events_imported}`);
    if (typeof data.total === 'number') parts.push(`Total: ${data.total}`);
    // Nested stats (Circle sync: members, posts, events)
    if (data.members) parts.push(`\nMembers: ${data.members.created || 0} new, ${data.members.updated || 0} updated (${data.members.total || 0} total)`);
    if (data.posts) parts.push(`Posts→Articles: ${data.posts.created || 0} new, ${data.posts.updated || 0} updated`);
    if (data.events) parts.push(`Events: ${data.events.created || 0} new, ${data.events.updated || 0} updated`);
    queryClient.invalidateQueries();
    Alert.alert(`${title}`, parts.length ? parts.join('\n') : 'Sync completed successfully');
  };

  const logSync = async (
    source: string,
    status: 'success' | 'failure',
    startedAt: number,
    extra: Record<string, any> = {},
  ) => {
    try {
      await supabase.rpc('log_sync_run', {
        p_source: source,
        p_status: status,
        p_trigger: 'manual',
        p_duration_ms: Date.now() - startedAt,
        p_initiated_by: user?.email || null,
        ...extra,
      });
    } catch (e) {
      // best-effort logging only
    }
  };

  const syncWordPressMutation = useMutation({
    mutationFn: async () => {
      const startedAt = Date.now();
      try {
        const { data, error } = await supabase.functions.invoke('sync-wordpress', { body: {} });
        if (error) throw error;
        await logSync('wordpress', 'success', startedAt, {
          p_records_seen: data?.synced ?? null,
          p_records_created: data?.created ?? null,
          p_records_updated: data?.updated ?? null,
          p_details: data || null,
        });
        return data;
      } catch (e: any) {
        await logSync('wordpress', 'failure', startedAt, { p_error: String(e?.message || e) });
        throw e;
      }
    },
    onSuccess: (result) => showSyncResult('WordPress Sync', result),
    onError: (error: any) => Alert.alert('Sync failed', error.message),
  });

  const syncCircleMutation = useMutation({
    mutationFn: async () => {
      const startedAt = Date.now();
      try {
        const { data, error } = await supabase.functions.invoke('sync-circle', { body: {} });
        if (error) throw error;
        await logSync('circle', 'success', startedAt, {
          p_records_seen: data?.synced ?? null,
          p_records_created: data?.created ?? null,
          p_records_updated: data?.updated ?? null,
          p_details: data || null,
        });
        return data;
      } catch (e: any) {
        await logSync('circle', 'failure', startedAt, { p_error: String(e?.message || e) });
        throw e;
      }
    },
    onSuccess: (result) => showSyncResult('Circle.so Sync', result),
    onError: (error: any) => Alert.alert('Sync failed', error.message),
  });

  const syncEventbriteMutation = useMutation({
    mutationFn: async () => {
      const startedAt = Date.now();
      try {
        const { data, error } = await supabase.functions.invoke('sync-eventbrite', { body: {} });
        if (error) throw error;
        await logSync('eventbrite', 'success', startedAt, { p_details: data || null });
        return data;
      } catch (e: any) {
        await logSync('eventbrite', 'failure', startedAt, { p_error: String(e?.message || e) });
        throw e;
      }
    },
    onSuccess: (result) => showSyncResult('Eventbrite Sync', result),
    onError: (error: any) => Alert.alert('Sync failed', error.message),
  });

  const syncHumanitixMutation = useMutation({
    mutationFn: async () => {
      const startedAt = Date.now();
      try {
        // Per-event sync requires event_id, so loop over every event that has
        // a humanitix_id set. Real ticket purchase data also flows in live via
        // the humanitix-webhook edge fn — this is just a manual reconciliation.
        const { data: events, error: evErr } = await supabase
          .from('events')
          .select('id, title, humanitix_id')
          .not('humanitix_id', 'is', null);
        if (evErr) throw evErr;
        if (!events || events.length === 0) {
          throw new Error('No events with a humanitix_id set. Add the Humanitix event ID in Event settings first.');
        }
        const results: any[] = [];
        for (const ev of events) {
          try {
            const { data, error } = await supabase.functions.invoke('sync-humanitix', { body: { event_id: ev.id } });
            if (error) throw error;
            results.push({ event: ev.title, ...(data || {}) });
          } catch (e: any) {
            results.push({ event: ev.title, error: String(e?.message || e) });
          }
        }
        const summary = { synced_events: results.length, results };
        await logSync('humanitix', 'success', startedAt, { p_details: summary });
        return summary;
      } catch (e: any) {
        await logSync('humanitix', 'failure', startedAt, { p_error: String(e?.message || e) });
        throw e;
      }
    },
    onSuccess: (result) => showSyncResult('Humanitix Sync', result),
    onError: (error: any) => Alert.alert('Sync failed', error.message),
  });

  type SyncItem = {
    title: string;
    description: string;
    icon: string;
    color: string;
    mutation: UseMutationResult<any, any, any, any>;
    disabled?: boolean;
  };

  const SYNC_ITEMS: SyncItem[] = [
    {
      title: 'WordPress / WooCommerce',
      description: 'Sync member subscriptions, orders, and account data from WordPress/WooCommerce',
      icon: 'globe',
      color: COLORS.blue,
      mutation: syncWordPressMutation,
    },
    {
      title: 'Circle.so Community',
      description: 'Sync members, spaces, and posts from Circle.so',
      icon: 'circle',
      color: COLORS.purple,
      mutation: syncCircleMutation,
    },
    {
      title: 'Eventbrite',
      description: 'Import events and sync ticket/RSVP data from Eventbrite',
      icon: 'ticket',
      color: COLORS.orange,
      mutation: syncEventbriteMutation,
    },
    {
      title: 'Humanitix',
      description: 'Reconcile ticket data for every event with a Humanitix ID. (Live purchases also stream in via webhook.)',
      icon: 'sparkles',
      color: COLORS.cyan,
      mutation: syncHumanitixMutation,
    },
  ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.background }} contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100 }}>
      <HeaderBack title="Sync Settings" onBack={() => navigation.goBack()} />

      <Text style={{ color: COLORS.textSecondary, fontSize: 14, marginBottom: SPACING.xl }}>
        Manually trigger data synchronization with external services
      </Text>

      {SYNC_ITEMS.map((item) => (
        <Card key={item.title} style={{ marginBottom: SPACING.lg, padding: SPACING.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            <Icon name={item.icon} size={32} color={item.color} style={{ marginRight: SPACING.md }} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: 'bold' }}>{item.title}</Text>
              <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginTop: SPACING.xs, marginBottom: SPACING.md }}>
                {item.description}
              </Text>
              <Button
                title={item.disabled ? 'Not Connected' : item.mutation.isPending ? 'Syncing...' : 'Sync Now'}
                onPress={() => item.mutation.mutate(undefined)}
                loading={item.mutation.isPending}
                disabled={item.disabled}
                variant="outline"
              />
            </View>
          </View>
        </Card>
      ))}
    </ScrollView>
  );
}

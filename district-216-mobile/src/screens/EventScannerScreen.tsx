import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Animated, Vibration, ScrollView, TouchableOpacity, Modal, FlatList } from 'react-native';
import Toast from 'react-native-toast-message';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../api/supabase';
import { useAuth } from '../lib/AuthContext';
import feedback from '../lib/feedback';
import { COLORS, SPACING, RADIUS } from '../lib/theme';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Icon } from '../components/ui/Icon';
import { useTonightEvent } from '../hooks/useTonightEvent';
import { enqueueCheckIn, drainQueue, getQueueSize } from '../lib/offlineCheckInQueue';

/**
 * EventScannerScreen — robust ticket QR/barcode scanner.
 *
 * Supports THREE QR formats:
 *   1. Eventbrite numeric barcode (e.g. "1234567890123") — looked up via rsvps.check_in_code
 *   2. Humanitix ticket reference (e.g. "HX-XXXX") — looked up via rsvps.check_in_code
 *   3. D216 in-app JSON QR ({ rsvp_id, event_id, email })
 *
 * Event resolution order (no need to pick beforehand):
 *   * route.params.event  — explicit override from EventDetail
 *   * tonight's event    — auto-detected by date / is_tonight_list flag
 *   * staff picker       — modal listing upcoming events when neither exists
 *   * QR-driven         — D216 JSON with event_id auto-selects; barcode auto-selects
 *                        when there's exactly one matching upcoming event
 */
export default function EventScannerScreen({ navigation, route }: any) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [permission, requestPermission] = useCameraPermissions();
  const [paused, setPaused] = useState(false);
  const cooldownRef = useRef(false);
  const flashAnim = useRef(new Animated.Value(0)).current;
  const [scanLog, setScanLog] = useState<Array<{ ok: boolean; name: string; ticket?: string; time: string }>>([]);

  const { data: tonightEvent } = useTonightEvent();
  // Local override lets staff change event mid-session, or pick one when
  // there's no tonight event configured.
  const [overrideEvent, setOverrideEvent] = useState<any>(null);
  const [showPicker, setShowPicker] = useState(false);
  const event = overrideEvent || route?.params?.event || tonightEvent;

  // Upcoming events for the picker + cross-event barcode search.
  const { data: upcomingEvents = [] } = useQuery({
    queryKey: ['scanner-upcoming-events'],
    queryFn: async () => {
      const since = new Date();
      since.setHours(0, 0, 0, 0);
      const horizon = new Date();
      horizon.setDate(horizon.getDate() + 60);
      const { data } = await supabase
        .from('events')
        .select('id, title, date, eventbrite_id, humanitix_id, image_url, is_tonight_list')
        .gte('date', since.toISOString())
        .lte('date', horizon.toISOString())
        .order('date', { ascending: true })
        .limit(50);
      return data ?? [];
    },
    staleTime: 60_000,
  });

  // If staff first opens the scanner with no resolvable event, surface the picker automatically.
  useEffect(() => {
    if (!event && upcomingEvents.length > 0) setShowPicker(true);
  }, [event, upcomingEvents.length]);

  // Offline check-in queue: track size + auto-drain on mount and periodically.
  const [queueSize, setQueueSize] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      const n = await getQueueSize();
      if (!cancelled) setQueueSize(n);
    };
    const tryDrain = async () => {
      const before = await getQueueSize();
      if (before === 0) { if (!cancelled) setQueueSize(0); return; }
      const res = await drainQueue();
      if (cancelled) return;
      setQueueSize(res.remaining);
      if (res.sent > 0) {
        Toast.show({
          type: 'success',
          text1: `Synced ${res.sent} queued check-in${res.sent === 1 ? '' : 's'}`,
          position: 'top',
          visibilityTime: 1800,
        });
        queryClient.invalidateQueries({ queryKey: ['scanner-live-count'] });
        queryClient.invalidateQueries({ queryKey: ['event-check-ins-detail'] });
      }
    };
    refresh();
    tryDrain();
    const interval = setInterval(tryDrain, 30_000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [queryClient]);

  // Live count of check-ins for this event (auto-refreshes every 10s)
  const { data: liveCheckIns = [] } = useQuery({
    queryKey: ['scanner-live-count', event?.id],
    queryFn: async () => {
      if (!event) return [];
      const { data } = await supabase
        .from('event_check_ins')
        .select('id')
        .eq('event_id', event.id)
        .is('checked_out_at', null);
      return data ?? [];
    },
    enabled: !!event,
    refetchInterval: 10_000,
  });

  const flash = () => {
    flashAnim.setValue(0);
    Animated.sequence([
      Animated.timing(flashAnim, { toValue: 1, duration: 150, useNativeDriver: false }),
      Animated.timing(flashAnim, { toValue: 0, duration: 600, useNativeDriver: false }),
    ]).start();
  };

  const checkInMutation = useMutation({
    mutationFn: async (code: string) => {
      const trimmed = code.trim();
      let rsvp: any = null;
      // Resolve the event: caller may pass `event` from outer scope, but we
      // also try to discover it from the QR itself when no event is set.
      let resolvedEvent: any = event;

      // 1) JSON (D216 in-app QR) — auto-resolves event_id even without tonight event.
      try {
        const parsed = JSON.parse(trimmed);
        const id = parsed.rsvp_id || parsed.id;
        if (id) {
          const { data } = await supabase.from('rsvps').select('*').eq('id', id).limit(1);
          if (data && data.length) {
            rsvp = data[0];
            if (!resolvedEvent && rsvp.event_id) {
              const { data: ev } = await supabase
                .from('events').select('*').eq('id', rsvp.event_id).limit(1);
              if (ev && ev.length) resolvedEvent = ev[0];
            }
          }
        }
      } catch {
        /* not JSON, fall through */
      }

      // 2) Plain barcode → check_in_code lookup
      if (!rsvp) {
        // If we already know the event, scope to it. Otherwise search across
        // all upcoming events to auto-pick.
        let q = supabase.from('rsvps').select('*').eq('check_in_code', trimmed).limit(5);
        if (resolvedEvent) q = q.eq('event_id', resolvedEvent.id);
        const { data } = await q;
        if (data && data.length) {
          if (!resolvedEvent) {
            // Filter to upcoming events only.
            const upcomingIds = new Set(upcomingEvents.map((e: any) => e.id));
            const matches = data.filter((r: any) => upcomingIds.has(r.event_id));
            if (matches.length === 1) {
              rsvp = matches[0];
              const ev = upcomingEvents.find((e: any) => e.id === rsvp.event_id);
              if (ev) resolvedEvent = ev;
            } else if (matches.length > 1) {
              throw new Error('Ticket matches multiple events — pick one with "Change event"');
            }
          } else {
            rsvp = data[0];
          }
        }
      }

      // 3) Suffix fallback (some QR readers prepend characters)
      if (!rsvp && resolvedEvent) {
        const { data } = await supabase
          .from('rsvps')
          .select('*')
          .eq('event_id', resolvedEvent.id)
          .ilike('check_in_code', `%${trimmed}%`)
          .limit(1);
        if (data && data.length) rsvp = data[0];
      }

      // 4) On-demand Eventbrite API lookup (no webhook needed)
      if (!rsvp && resolvedEvent && (resolvedEvent as any).eventbrite_id) {
        const { data: lookup, error: lookupErr } = await supabase.functions.invoke('sync-eventbrite', {
          body: { event_id: resolvedEvent.id, mode: 'lookup_barcode', barcode: trimmed },
        });
        if (lookupErr) {
          throw new Error(lookupErr.message || 'Eventbrite lookup failed');
        }
        if (lookup?.found && lookup.cancelled) {
          throw new Error(`Ticket is ${lookup.attendee?.status || 'cancelled'}`);
        }
        if (lookup?.found && lookup.rsvp_id) {
          const { data } = await supabase.from('rsvps').select('*').eq('id', lookup.rsvp_id).limit(1);
          if (data && data.length) rsvp = data[0];
        }
      }

      if (!resolvedEvent) {
        throw new Error('No event selected — tap "Pick event" then scan');
      }
      if (!rsvp) throw new Error('Ticket not found for this event');
      if (rsvp.status === 'cancelled' || rsvp.status === 'refunded') {
        throw new Error(`Ticket is ${rsvp.status}`);
      }

      // Already checked in?
      const { data: existing } = await supabase
        .from('event_check_ins')
        .select('id')
        .eq('event_id', resolvedEvent.id)
        .eq('user_email', rsvp.user_email || '')
        .is('checked_out_at', null)
        .limit(1);
      if (existing && existing.length > 0) {
        throw new Error(`${rsvp.user_name || 'Guest'} already checked in`);
      }

      const checkInPayload = {
        event_id: resolvedEvent.id,
        user_name: rsvp.user_name || 'Guest',
        user_email: rsvp.user_email || '',
        check_in_method: 'qr_code',
        check_in_time: new Date().toISOString(),
      };

      let queuedOffline = false;
      try {
        const { error: ciErr } = await supabase.from('event_check_ins').insert(checkInPayload);
        if (ciErr) {
          // Network/transient errors → queue offline so the scan isn't lost.
          const msg = String(ciErr.message || '').toLowerCase();
          if (msg.includes('network') || msg.includes('fetch') || msg.includes('timeout')) {
            await enqueueCheckIn({ ...checkInPayload, rsvp_id: rsvp.id ?? null });
            queuedOffline = true;
          } else {
            throw ciErr;
          }
        }
      } catch (e: any) {
        const msg = String(e?.message || '').toLowerCase();
        if (msg.includes('network') || msg.includes('fetch') || msg.includes('timeout')) {
          await enqueueCheckIn({ ...checkInPayload, rsvp_id: rsvp.id ?? null });
          queuedOffline = true;
        } else {
          throw e;
        }
      }

      if (!queuedOffline) {
        await supabase.from('rsvps').update({ status: 'checked_in' }).eq('id', rsvp.id);
      }

      // If we just auto-resolved an event from the QR, lock it in for subsequent scans.
      if (!event || event.id !== resolvedEvent.id) setOverrideEvent(resolvedEvent);

      const ticketSource = rsvp.source ||
        (rsvp.check_in_code?.startsWith('EB-') ? 'eventbrite' :
         rsvp.check_in_code?.startsWith('HX-') ? 'humanitix' : 'app');

      return {
        name: rsvp.user_name || 'Guest',
        email: rsvp.user_email || '',
        ticket: ticketSource,
        ticketType: rsvp.ticket_type || null,
        amountPaid: rsvp.amount_paid != null ? Number(rsvp.amount_paid) : null,
        phone: rsvp.phone || null,
        eventTitle: resolvedEvent.title,
        queuedOffline,
      };
    },
    onSuccess: (data) => {
      if (data.queuedOffline) feedback.warning(); else feedback.scan();
      flash();
      if (data.queuedOffline) {
        getQueueSize().then(setQueueSize).catch(() => {});
      }
      Toast.show({
        type: data.queuedOffline ? 'info' : 'success',
        text1: data.queuedOffline ? '⏳ Queued (offline)' : `✓ ${data.name}`,
        text2: [
          data.eventTitle,
          data.ticketType,
          data.amountPaid != null && data.amountPaid > 0 ? `$${data.amountPaid.toFixed(2)}` : null,
          data.ticket && data.ticket !== 'app' ? data.ticket : null,
        ].filter(Boolean).join(' · '),
        position: 'top',
        visibilityTime: 2400,
      });
      // Send check-in confirmation email (non-blocking, skip when queued offline).
      if (!data.queuedOffline && data.email && data.email.includes('@') && !data.email.endsWith('@d216.local')) {
        supabase.functions.invoke('send-email', {
          body: {
            type: 'check_in_confirmation',
            data: {
              recipient_email: data.email,
              user_name: data.name,
              event_title: data.eventTitle,
              check_in_time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
              app_url: 'https://district216.com',
            },
          },
        }).catch((err: any) => console.warn('Check-in email failed:', err?.message));
      }
      setScanLog((prev) => [
        { ok: true, name: data.name, ticket: data.ticket, time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) },
        ...prev,
      ].slice(0, 5));
      queryClient.invalidateQueries({ queryKey: ['scanner-live-count'] });
      queryClient.invalidateQueries({ queryKey: ['event-check-ins-detail'] });
      queryClient.invalidateQueries({ queryKey: ['event-rsvps'] });
      queryClient.invalidateQueries({ queryKey: ['tonight-check-ins'] });
    },
    onError: (err: any) => {
      feedback.error();
      flash();
      Toast.show({
        type: 'error',
        text1: 'Scan Failed',
        text2: err.message || 'Try again',
        position: 'top',
        visibilityTime: 2400,
      });
      setScanLog((prev) => [
        { ok: false, name: err.message, time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) },
        ...prev,
      ].slice(0, 5));
    },
  });

  const handleBarCodeScanned = ({ data }: { data: string }) => {
    if (cooldownRef.current || paused) return;
    cooldownRef.current = true;
    checkInMutation.mutate(data);
    setTimeout(() => { cooldownRef.current = false; }, 1500);
  };

  if (!permission) {
    return (
      <View style={styles.centerContainer}>
        <Text style={{ color: COLORS.textSecondary }}>Requesting camera permission…</Text>
      </View>
    );
  }
  if (!permission.granted) {
    return (
      <View style={styles.centerContainer}>
        <Card style={{ padding: SPACING.xl, alignItems: 'center', width: '100%' }}>
          <Icon name="camera" size={56} color={COLORS.textSecondary} style={{ marginBottom: SPACING.lg }} />
          <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold', marginBottom: SPACING.sm }}>
            Camera Access Required
          </Text>
          <Text style={{ color: COLORS.textSecondary, fontSize: 14, textAlign: 'center', marginBottom: SPACING.xl }}>
            Grant camera permission to scan QR codes and ticket barcodes.
          </Text>
          <Button title="Grant Permission" onPress={requestPermission} fullWidth />
          <View style={{ height: SPACING.sm }} />
          <Button title="Back" variant="outline" onPress={() => navigation.goBack()} fullWidth />
        </Card>
      </View>
    );
  }
  if (!event) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background }}>
        <View style={styles.centerContainer}>
          <Card style={{ padding: SPACING.xl, alignItems: 'center', width: '100%' }}>
            <Icon name="warning" size={56} color={COLORS.warning} style={{ marginBottom: SPACING.lg }} />
            <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold', marginBottom: SPACING.sm }}>
              Pick an event to scan for
            </Text>
            <Text style={{ color: COLORS.textSecondary, fontSize: 14, textAlign: 'center', marginBottom: SPACING.xl }}>
              No event is flagged for tonight. Choose one below or set Tonight's List from Staff Events.
            </Text>
            <Button title="Pick event" onPress={() => setShowPicker(true)} fullWidth />
            <View style={{ height: SPACING.sm }} />
            <Button title="Back" variant="outline" onPress={() => navigation.goBack()} fullWidth />
          </Card>
        </View>
        <EventPickerModal
          visible={showPicker}
          events={upcomingEvents}
          onClose={() => setShowPicker(false)}
          onPick={(e) => { setOverrideEvent(e); setShowPicker(false); }}
        />
      </View>
    );
  }

  const flashColor = flashAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(0,0,0,0)', COLORS.success + '70'],
  });

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      {/* Header */}
      <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.lg, paddingBottom: SPACING.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: '800' }}>Scan Tickets</Text>
            <TouchableOpacity onPress={() => setShowPicker(true)} activeOpacity={0.7}>
              <Text style={{ color: COLORS.primary, fontSize: 12, marginTop: 2, textDecorationLine: 'underline' }} numberOfLines={1}>
                {event.title} · change
              </Text>
            </TouchableOpacity>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ color: COLORS.success, fontWeight: '800', fontSize: 22 }}>{liveCheckIns.length}</Text>
            <Text style={{ color: COLORS.textMuted, fontSize: 10 }}>checked in</Text>
            {queueSize > 0 && (
              <TouchableOpacity
                onPress={async () => {
                  const res = await drainQueue();
                  setQueueSize(res.remaining);
                  Toast.show({
                    type: res.sent > 0 ? 'success' : 'info',
                    text1: res.sent > 0 ? `Synced ${res.sent}` : `Queue: ${res.remaining}`,
                    text2: res.remaining > 0 ? 'Still offline — try again' : undefined,
                    position: 'top',
                    visibilityTime: 1600,
                  });
                  if (res.sent > 0) {
                    queryClient.invalidateQueries({ queryKey: ['scanner-live-count'] });
                  }
                }}
                style={{ marginTop: 4, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: '#F59E0B22', borderRadius: 4 }}
              >
                <Text style={{ color: '#F59E0B', fontSize: 9, fontWeight: '700' }}>⏳ {queueSize} queued · sync</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      {/* Camera */}
      <View style={{ flex: 1, marginHorizontal: SPACING.lg, borderRadius: RADIUS.lg, overflow: 'hidden', position: 'relative' }}>
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr', 'pdf417', 'code128', 'code39', 'ean13', 'ean8', 'upc_a', 'upc_e'] }}
          onBarcodeScanned={paused || checkInMutation.isPending ? undefined : handleBarCodeScanned}
        />
        <View style={styles.scanOverlay} pointerEvents="none">
          <View style={styles.scanFrame}>
            <View style={[styles.corner, { top: -2, left: -2, borderTopWidth: 4, borderLeftWidth: 4 }]} />
            <View style={[styles.corner, { top: -2, right: -2, borderTopWidth: 4, borderRightWidth: 4 }]} />
            <View style={[styles.corner, { bottom: -2, left: -2, borderBottomWidth: 4, borderLeftWidth: 4 }]} />
            <View style={[styles.corner, { bottom: -2, right: -2, borderBottomWidth: 4, borderRightWidth: 4 }]} />
          </View>
        </View>
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFillObject, { backgroundColor: flashColor }]}
        />
        <View style={{ position: 'absolute', top: SPACING.sm, left: SPACING.sm, flexDirection: 'row', gap: 6 }}>
          <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.8} style={styles.chip}>
            <Icon name="back" size={14} color={COLORS.white} />
            <Text style={styles.chipText}>Back</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setPaused(!paused)}
            activeOpacity={0.8}
            style={[styles.chip, { backgroundColor: paused ? COLORS.warning + 'd0' : 'rgba(0,0,0,0.55)' }]}
          >
            <Icon name={paused ? 'play' : 'pause'} size={14} color={COLORS.white} />
            <Text style={styles.chipText}>{paused ? 'Resume' : 'Pause'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setShowPicker(true)}
            activeOpacity={0.8}
            style={styles.chip}
          >
            <Icon name="calendar" size={14} color={COLORS.white} />
            <Text style={styles.chipText}>Change event</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Recent scans log */}
      <View style={{ paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm, maxHeight: 180 }}>
        {scanLog.length === 0 ? (
          <Text style={{ color: COLORS.textMuted, fontSize: 12, textAlign: 'center', paddingVertical: SPACING.md }}>
            Point camera at a ticket QR or Eventbrite barcode
          </Text>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false}>
            {scanLog.map((entry, i) => (
              <View
                key={i}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: entry.ok ? COLORS.success + '15' : COLORS.error + '15',
                  borderRadius: RADIUS.sm,
                  borderLeftWidth: 3,
                  borderLeftColor: entry.ok ? COLORS.success : COLORS.error,
                  padding: 8,
                  marginBottom: 4,
                }}
              >
                <Icon
                  name={entry.ok ? 'checkmark-circle' : 'close'}
                  size={14}
                  color={entry.ok ? COLORS.success : COLORS.error}
                  style={{ marginRight: 8 }}
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: COLORS.white, fontSize: 12, fontWeight: '600' }} numberOfLines={1}>
                    {entry.name}
                  </Text>
                  {entry.ticket && entry.ticket !== 'app' && (
                    <Text style={{ color: COLORS.textMuted, fontSize: 10 }}>{entry.ticket}</Text>
                  )}
                </View>
                <Text style={{ color: COLORS.textMuted, fontSize: 10 }}>{entry.time}</Text>
              </View>
            ))}
          </ScrollView>
        )}
      </View>

      <EventPickerModal
        visible={showPicker}
        events={upcomingEvents}
        currentEventId={event?.id}
        onClose={() => setShowPicker(false)}
        onPick={(e) => { setOverrideEvent(e); setShowPicker(false); }}
      />
    </View>
  );
}

/** Modal that lets staff pick which event to scan for. */
function EventPickerModal({
  visible, events, currentEventId, onClose, onPick,
}: {
  visible: boolean;
  events: any[];
  currentEventId?: string;
  onClose: () => void;
  onPick: (e: any) => void;
}) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}>
        <View style={{
          backgroundColor: COLORS.background,
          borderTopLeftRadius: RADIUS.lg,
          borderTopRightRadius: RADIUS.lg,
          paddingTop: SPACING.lg,
          paddingHorizontal: SPACING.lg,
          paddingBottom: SPACING.xl,
          maxHeight: '80%',
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: SPACING.md }}>
            <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: '800' }}>Pick event to scan</Text>
            <TouchableOpacity onPress={onClose}>
              <Icon name="close" size={22} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>
          {events.length === 0 ? (
            <Text style={{ color: COLORS.textSecondary, fontSize: 13, paddingVertical: SPACING.lg, textAlign: 'center' }}>
              No upcoming events found.
            </Text>
          ) : (
            <FlatList
              data={events}
              keyExtractor={(e) => e.id}
              ItemSeparatorComponent={() => <View style={{ height: 6 }} />}
              renderItem={({ item }) => {
                const isCurrent = item.id === currentEventId;
                const dt = item.date ? new Date(item.date) : null;
                return (
                  <TouchableOpacity
                    onPress={() => onPick(item)}
                    activeOpacity={0.8}
                    style={{
                      backgroundColor: isCurrent ? COLORS.primary + '22' : COLORS.cardBg,
                      borderColor: isCurrent ? COLORS.primary : 'transparent',
                      borderWidth: 1,
                      borderRadius: RADIUS.md,
                      padding: SPACING.md,
                    }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <View style={{ flex: 1, paddingRight: SPACING.sm }}>
                        <Text style={{ color: COLORS.white, fontSize: 15, fontWeight: '700' }} numberOfLines={1}>
                          {item.title}
                        </Text>
                        {dt && (
                          <Text style={{ color: COLORS.textSecondary, fontSize: 12, marginTop: 2 }}>
                            {dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                            {' \u00b7 '}
                            {dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                          </Text>
                        )}
                        <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
                          {item.is_tonight_list && (
                            <View style={{ backgroundColor: COLORS.success + '33', paddingHorizontal: 6, paddingVertical: 2, borderRadius: RADIUS.sm }}>
                              <Text style={{ color: COLORS.success, fontSize: 9, fontWeight: '700' }}>TONIGHT</Text>
                            </View>
                          )}
                          {item.eventbrite_id && (
                            <View style={{ backgroundColor: '#f0581f33', paddingHorizontal: 6, paddingVertical: 2, borderRadius: RADIUS.sm }}>
                              <Text style={{ color: '#f0581f', fontSize: 9, fontWeight: '700' }}>EVENTBRITE</Text>
                            </View>
                          )}
                          {item.humanitix_id && (
                            <View style={{ backgroundColor: COLORS.success + '33', paddingHorizontal: 6, paddingVertical: 2, borderRadius: RADIUS.sm }}>
                              <Text style={{ color: COLORS.success, fontSize: 9, fontWeight: '700' }}>HUMANITIX</Text>
                            </View>
                          )}
                        </View>
                      </View>
                      {isCurrent && <Icon name="checkmark-circle" size={22} color={COLORS.primary} />}
                    </View>
                  </TouchableOpacity>
                );
              }}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  centerContainer: {
    flex: 1, backgroundColor: COLORS.background,
    justifyContent: 'center', alignItems: 'center', padding: SPACING.xl,
  },
  scanOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center', alignItems: 'center',
  },
  scanFrame: {
    width: 240, height: 240,
    borderRadius: RADIUS.lg,
    backgroundColor: 'transparent',
  },
  corner: {
    position: 'absolute',
    width: 28, height: 28,
    borderColor: COLORS.primary,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  chipText: { color: COLORS.white, fontSize: 11, fontWeight: '700' },
});

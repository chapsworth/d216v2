import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, Modal, ImageBackground, Switch, Platform, KeyboardAvoidingView } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../api/supabase';
import { useAuth } from '../lib/AuthContext';
import { COLORS, SPACING, RADIUS } from '../lib/theme';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { HeaderBack, SearchBar, LoadingScreen, StatsCard } from '../components/ui/Common';
import { Icon } from '../components/ui/Icon';
import { format } from 'date-fns';

const EMPTY_FORM = {
  title: '', date: '', end_date: '', location: '', event_type: 'regular',
  description: '', eventbrite_event_id: '', humanitix_event_id: '',
  category: '', venue_id: '', capacity: '', ticket_price: '',
  ticket_url: '', image_url: '', is_featured: false, is_members_only: false,
};

const EVENT_TYPES = ['regular', 'workshop', 'meetup', 'marquee', 'social', 'networking', 'other'];
const CATEGORIES = ['music', 'art', 'tech', 'food', 'culture', 'wellness', 'business', 'social', 'other'];

export default function StaffEventsScreen({ navigation, route }: any) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTonight, setFilterTonight] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState<any>(null);
  const [eventForm, setEventForm] = useState({ ...EMPTY_FORM });

  useEffect(() => {
    if (route?.params?.openCreate) {
      setEditingEvent(null);
      setEventForm({ ...EMPTY_FORM });
      setShowForm(true);
      navigation.setParams({ openCreate: undefined });
    }
  }, [route?.params?.openCreate]);

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['events'],
    queryFn: async () => { const { data, error } = await supabase.from('events').select('*').order('date', { ascending: false }).limit(200); if (error) throw error; return data ?? []; },
    enabled: !!user,
  });

  const { data: venues = [] } = useQuery({
    queryKey: ['venues'],
    queryFn: async () => { const { data, error } = await supabase.from('venues').select('*'); if (error) throw error; return data ?? []; },
    enabled: !!user,
  });

  const setTonightListMutation = useMutation({
    mutationFn: async (eventId: string) => {
      const { data: allEvents, error } = await supabase.from('events').select('*');
      if (error) throw error;
      const updates = (allEvents ?? []).filter((e: any) => e.is_tonight_list && e.id !== eventId).map((e: any) =>
        supabase.from('events').update({ is_tonight_list: false }).eq('id', e.id)
      );
      await Promise.all(updates);
      const { error: e2 } = await supabase.from('events').update({ is_tonight_list: true }).eq('id', eventId);
      if (e2) throw e2;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['tonight-event'] });
      Alert.alert("Tonight's List updated!");
    },
  });

  const deleteEventMutation = useMutation({
    mutationFn: async (eventId: string) => { const { error } = await supabase.from('events').delete().eq('id', eventId); if (error) throw error; },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      Alert.alert('Event deleted');
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (formData: any) => {
      const payload = { ...formData };
      // Ensure event_type is always lowercase and valid
      if (payload.event_type) payload.event_type = String(payload.event_type).toLowerCase();
      if (payload.capacity) payload.capacity = parseInt(payload.capacity, 10);
      if (payload.ticket_price) payload.ticket_price = parseFloat(payload.ticket_price);
      // Mirror legacy + canonical column names so both old and new code paths see the link.
      if (payload.eventbrite_event_id && !payload.eventbrite_id) payload.eventbrite_id = payload.eventbrite_event_id;
      if (payload.eventbrite_id && !payload.eventbrite_event_id) payload.eventbrite_event_id = payload.eventbrite_id;
      if (payload.humanitix_event_id && !payload.humanitix_id) payload.humanitix_id = payload.humanitix_event_id;
      if (payload.humanitix_id && !payload.humanitix_event_id) payload.humanitix_event_id = payload.humanitix_id;
      // Nullify ALL empty strings — prevents UUID/NUMERIC/TIMESTAMPTZ column type errors in Postgres
      Object.keys(payload).forEach(k => { if (payload[k] === '') payload[k] = null; });
      if (editingEvent) {
        const { data, error } = await supabase.from('events').update(payload).eq('id', editingEvent.id).select().single();
        if (error) throw error;
        return data;
      }
      const { data, error } = await supabase.from('events').insert(payload).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      setShowForm(false);
      setEditingEvent(null);
      setEventForm({ ...EMPTY_FORM });
      Alert.alert(editingEvent ? 'Event updated!' : 'Event created!');
    },
    onError: (err: any) => Alert.alert('Error', err.message),
  });

  const syncEventbriteMutation = useMutation({
    mutationFn: async (eventId: string) => { const { data, error } = await supabase.functions.invoke('sync-eventbrite', { body: { event_id: eventId } }); if (error) throw error; return data; },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      Alert.alert('Eventbrite data synced!');
    },
    onError: (error: any) => Alert.alert('Sync failed', error.message),
  });

  const syncHumanitixMutation = useMutation({
    mutationFn: async (eventId: string) => { const { data, error } = await supabase.functions.invoke('sync-humanitix', { body: { event_id: eventId } }); if (error) throw error; return data; },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      Alert.alert('Humanitix sync completed!');
    },
    onError: (error: any) => Alert.alert('Sync failed', error.message),
  });

  const openEdit = (event: any) => {
    setEditingEvent(event);
    setEventForm({
      title: event.title || '',
      date: event.date || '',
      end_date: event.end_date || '',
      location: event.location || '',
      event_type: event.event_type || 'regular',
      description: event.description || '',
      eventbrite_event_id: event.eventbrite_event_id || event.eventbrite_id || '',
      humanitix_event_id: event.humanitix_event_id || event.humanitix_id || '',
      category: event.category || '',
      venue_id: event.venue_id || '',
      capacity: event.capacity ? String(event.capacity) : '',
      ticket_price: event.ticket_price ? String(event.ticket_price) : '',
      ticket_url: event.ticket_url || '',
      image_url: event.image_url || '',
      is_featured: event.is_featured || false,
      is_members_only: event.is_members_only || false,
    });
    setShowForm(true);
  };

  if (isLoading) return <LoadingScreen message="Loading Events..." />;

  // Boundaries: start of today (midnight) and start of tomorrow (midnight)
  const now = new Date();
  const todayStart = new Date(now); todayStart.setHours(0, 0, 0, 0);
  const tomorrowStart = new Date(todayStart); tomorrowStart.setDate(todayStart.getDate() + 1);

  const searchFiltered = events.filter((e: any) =>
    (!searchTerm || e.title?.toLowerCase().includes(searchTerm.toLowerCase())) &&
    (!filterTonight || e.is_tonight_list)
  );

  // Tonight: flagged as is_tonight_list OR happening today — but never past events
  const tonightEvents = searchFiltered
    .filter((e: any) => {
      const d = new Date(e.date);
      if (d < todayStart) return false;
      return e.is_tonight_list || d < tomorrowStart;
    })
    .sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Upcoming: future events (after today), excluding ones pulled into Tonight by flag
  const upcomingEvents = searchFiltered
    .filter((e: any) => {
      const d = new Date(e.date);
      return d >= tomorrowStart && !e.is_tonight_list;
    })
    .sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Past: before today started (includes stale is_tonight_list events)
  const pastEvents = searchFiltered
    .filter((e: any) => new Date(e.date) < todayStart)
    .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const updateField = (key: string, val: any) => setEventForm((f) => ({ ...f, [key]: val }));

  const EventSection = ({ title, icon, children, count }: any) => (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: SPACING.xl, marginBottom: SPACING.md }}>
        <Icon name={icon} size={20} color={COLORS.white} style={{ marginRight: SPACING.xs }} />
        <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold' }}>{title} ({count})</Text>
      </View>
      {children}
    </>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.background }} contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100 }}>
      <HeaderBack title="Event Management" onBack={() => navigation.goBack()} />

      <View style={{ flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.lg }}>
        <StatsCard title="Upcoming" value={upcomingEvents.length} color={COLORS.primary} />
        <StatsCard title="Total" value={events.length} color={COLORS.secondary} />
        <StatsCard title="Tonight" value={events.filter((e: any) => { const d = new Date(e.date); return d >= todayStart && (e.is_tonight_list || d < tomorrowStart); }).length} color={filterTonight ? COLORS.warning : COLORS.cardBorder} onPress={() => setFilterTonight(f => !f)} />
      </View>

      <View style={{ flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.lg }}>
        <Button title="+ Create Event" onPress={() => { setEditingEvent(null); setEventForm({ ...EMPTY_FORM }); setShowForm(true); }} style={{ flex: 1 }} />
      </View>

      <SearchBar value={searchTerm} onChangeText={setSearchTerm} placeholder="Search events..." />

      {/* Tonight */}
      {tonightEvents.length > 0 && (
        <EventSection title="Tonight" icon="star" count={tonightEvents.length}>
          {tonightEvents.map((event: any) => (
            <EventCard
              key={event.id} event={event}
              onPress={() => navigation.navigate('EventDetail', { event })}
              onEdit={() => openEdit(event)}
              onDelete={() => Alert.alert('Delete Event', `Delete "${event.title}"?`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => deleteEventMutation.mutate(event.id) }])}
              onSetTonight={!event.is_tonight_list ? () => setTonightListMutation.mutate(event.id) : undefined}
              onSyncEB={(event.eventbrite_id || event.eventbrite_event_id) ? () => syncEventbriteMutation.mutate(event.id) : undefined}
              onSyncHX={(event.humanitix_id || event.humanitix_event_id) ? () => syncHumanitixMutation.mutate(event.id) : undefined}
              highlight
            />
          ))}
        </EventSection>
      )}

      {/* Upcoming */}
      <EventSection title="Upcoming" icon="calendar" count={upcomingEvents.length}>
        {upcomingEvents.map((event: any) => (
          <EventCard
            key={event.id} event={event}
            onPress={() => navigation.navigate('EventDetail', { event })}
            onEdit={() => openEdit(event)}
            onDelete={() => Alert.alert('Delete Event', `Delete "${event.title}"?`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => deleteEventMutation.mutate(event.id) }])}
            onSetTonight={() => setTonightListMutation.mutate(event.id)}
            onSyncEB={(event.eventbrite_id || event.eventbrite_event_id) ? () => syncEventbriteMutation.mutate(event.id) : undefined}
            onSyncHX={(event.humanitix_id || event.humanitix_event_id) ? () => syncHumanitixMutation.mutate(event.id) : undefined}
          />
        ))}
        {upcomingEvents.length === 0 && (
          <Text style={{ color: COLORS.textMuted, fontSize: 13, textAlign: 'center', paddingVertical: SPACING.md }}>No upcoming events</Text>
        )}
      </EventSection>

      {/* Past */}
      <EventSection title="Past Events" icon="document" count={pastEvents.length}>
        {pastEvents.slice(0, 20).map((event: any) => (
          <EventCard key={event.id} event={event}
            onPress={() => navigation.navigate('EventDetail', { event })}
            onEdit={() => openEdit(event)}
            onDelete={() => Alert.alert('Delete Event', `Delete "${event.title}"?`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => deleteEventMutation.mutate(event.id) }])}
            past
          />
        ))}
      </EventSection>

      {/* ── Full-screen Event Form ── */}
      <Modal visible={showForm} animationType="slide" presentationStyle="fullScreen">
        <EventFormModal
          editingEvent={editingEvent}
          eventForm={eventForm}
          updateField={updateField}
          venues={venues}
          saving={saveMutation.isPending}
          onSave={() => {
            if (!eventForm.title || !eventForm.date) { Alert.alert('Error', 'Title and date are required'); return; }
            saveMutation.mutate(eventForm);
          }}
          onCancel={() => { setShowForm(false); setEditingEvent(null); }}
        />
      </Modal>
    </ScrollView>
  );
}


/* ═══════════════════════════════════════════════════════════
   EventFormModal — Full-screen opaque form with sticky header
   ═══════════════════════════════════════════════════════════ */

/* ── DateTimePickerField ─────────────────────────────────────────────── */
function DateTimePickerField({
  label, value, onChange, optional = false,
}: { label: string; value: string; onChange: (iso: string) => void; optional?: boolean }) {
  const [open, setOpen] = useState(false);
  const [tempDate, setTempDate] = useState<Date>(new Date());

  const parsed = value && value.trim() ? new Date(value) : null;
  const isValid = parsed !== null && !isNaN(parsed.getTime());

  const handleOpen = () => {
    setTempDate(isValid && parsed ? parsed : new Date());
    setOpen(true);
  };

  const handleDone = () => {
    onChange(tempDate.toISOString());
    setOpen(false);
  };

  const handleClear = () => {
    onChange('');
    setOpen(false);
  };

  return (
    <>
      <TouchableOpacity
        onPress={handleOpen}
        activeOpacity={0.75}
        style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
          backgroundColor: COLORS.inputBg, borderRadius: RADIUS.md, borderWidth: 1,
          borderColor: COLORS.inputBorder, paddingHorizontal: 14, paddingVertical: 12,
          marginBottom: SPACING.md,
        }}
      >
        <View style={{ flex: 1 }}>
          <Text style={{ color: COLORS.textSecondary, fontSize: 11, marginBottom: 3 }}>{label}</Text>
          <Text style={{ color: isValid ? COLORS.white : COLORS.textMuted, fontSize: 14 }}>
            {isValid && parsed ? format(parsed, "EEE, MMM d yyyy  ·  h:mm a") : `Tap to set ${label.replace(' *', '').toLowerCase()}`}
          </Text>
        </View>
        <Icon name="calendar" size={18} color={COLORS.primary} />
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setOpen(false)} />
        <View style={{
          backgroundColor: '#12063a',
          borderTopLeftRadius: 22, borderTopRightRadius: 22,
          paddingTop: 16, paddingBottom: 40, paddingHorizontal: 20,
          borderTopWidth: 1, borderColor: COLORS.cardBorder,
        }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            {optional ? (
              <TouchableOpacity onPress={handleClear} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                <Text style={{ color: COLORS.error, fontSize: 16 }}>Clear</Text>
              </TouchableOpacity>
            ) : <View style={{ width: 56 }} />}
            <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: '700' }}>{label.replace(' *', '')}</Text>
            <TouchableOpacity onPress={handleDone} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
              <Text style={{ color: COLORS.primary, fontSize: 16, fontWeight: '700' }}>Done</Text>
            </TouchableOpacity>
          </View>
          <DateTimePicker
            value={tempDate}
            mode="datetime"
            display="spinner"
            onChange={(_, d) => { if (d) setTempDate(d); }}
            themeVariant="dark"
            accentColor={COLORS.primary}
            style={{ width: '100%' }}
          />
        </View>
      </Modal>
    </>
  );
}

function EventFormModal({ editingEvent, eventForm, updateField, venues, saving, onSave, onCancel }: any) {
  const insets = useSafeAreaInsets();

  const SectionLabel = ({ children }: { children: string }) => (
    <Text style={{ color: COLORS.textSecondary, fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: SPACING.xl, marginBottom: SPACING.sm }}>
      {children}
    </Text>
  );

  const ChipRow = ({ items, selected, onSelect, color = COLORS.primary }: any) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: SPACING.xs }}>
      {items.map((item: string) => (
        <TouchableOpacity key={item} onPress={() => onSelect(item)}
          style={{
            paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.full, marginRight: 8,
            backgroundColor: selected === item ? color : COLORS.cardBg,
            borderWidth: 1, borderColor: selected === item ? color : COLORS.cardBorder,
          }}>
          <Text style={{ color: COLORS.white, fontSize: 13, textTransform: 'capitalize' }}>{item}</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1, backgroundColor: COLORS.background }}
    >
      {/* ── Sticky header bar ── */}
      <View style={{
        paddingTop: insets.top + 8,
        paddingBottom: 12,
        paddingHorizontal: SPACING.lg,
        backgroundColor: COLORS.cardBg,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.cardBorder,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        <TouchableOpacity onPress={onCancel} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={{ color: COLORS.textSecondary, fontSize: 16 }}>Cancel</Text>
        </TouchableOpacity>
        <Text style={{ color: COLORS.white, fontSize: 17, fontWeight: '700' }}>
          {editingEvent ? 'Edit Event' : 'New Event'}
        </Text>
        <TouchableOpacity onPress={onSave} disabled={saving} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={{ color: saving ? COLORS.textMuted : COLORS.primary, fontSize: 16, fontWeight: '700' }}>
            {saving ? 'Saving…' : 'Save'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── Scrollable form body ── */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: SPACING.lg, paddingBottom: insets.bottom + 40 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Basics */}
        <SectionLabel>Basic Info</SectionLabel>
        <Input label="Title *" value={eventForm.title} onChangeText={(v: string) => updateField('title', v)} placeholder="Event name" />
        <Input label="Description" value={eventForm.description} onChangeText={(v: string) => updateField('description', v)} multiline numberOfLines={3} containerStyle={{ marginTop: SPACING.md }} placeholder="What is this event about?" />

        {/* Date & Time */}
        <SectionLabel>Date & Time</SectionLabel>
        <DateTimePickerField label="Start Date *" value={eventForm.date} onChange={(v: string) => updateField('date', v)} />
        <DateTimePickerField label="End Date" value={eventForm.end_date} onChange={(v: string) => updateField('end_date', v)} optional />

        {/* Location */}
        <SectionLabel>Location</SectionLabel>
        <Input label="Location" value={eventForm.location} onChangeText={(v: string) => updateField('location', v)} placeholder="Address or venue name" />
        {venues.length > 0 && (
          <View style={{ marginTop: SPACING.md }}>
            <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginBottom: SPACING.sm }}>Venue</Text>
            <ChipRow
              items={['None', ...venues.map((v: any) => v.name)]}
              selected={eventForm.venue_id ? venues.find((v: any) => v.id === eventForm.venue_id)?.name : 'None'}
              onSelect={(name: string) => {
                if (name === 'None') updateField('venue_id', '');
                else {
                  const found = venues.find((v: any) => v.name === name);
                  if (found) updateField('venue_id', found.id);
                }
              }}
            />
          </View>
        )}

        {/* Type & Category */}
        <SectionLabel>Classification</SectionLabel>
        <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginBottom: SPACING.sm }}>Event Type</Text>
        <ChipRow items={EVENT_TYPES} selected={eventForm.event_type} onSelect={(v: string) => updateField('event_type', v)} />
        <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginTop: SPACING.md, marginBottom: SPACING.sm }}>Category</Text>
        <ChipRow items={CATEGORIES} selected={eventForm.category} onSelect={(v: string) => updateField('category', v)} color={COLORS.secondary} />

        {/* Capacity & Tickets */}
        <SectionLabel>Capacity & Tickets</SectionLabel>
        <View style={{ flexDirection: 'row', gap: SPACING.md }}>
          <View style={{ flex: 1 }}>
            <Input label="Capacity" value={eventForm.capacity} onChangeText={(v: string) => updateField('capacity', v)} keyboardType="number-pad" placeholder="0" />
          </View>
          <View style={{ flex: 1 }}>
            <Input label="Ticket Price ($)" value={eventForm.ticket_price} onChangeText={(v: string) => updateField('ticket_price', v)} keyboardType="decimal-pad" placeholder="0.00" />
          </View>
        </View>
        <Input label="Ticket URL" value={eventForm.ticket_url} onChangeText={(v: string) => updateField('ticket_url', v)} containerStyle={{ marginTop: SPACING.md }} placeholder="https://" />

        {/* Image */}
        <SectionLabel>Media</SectionLabel>
        <Input label="Image URL" value={eventForm.image_url} onChangeText={(v: string) => updateField('image_url', v)} placeholder="https://" />

        {/* Toggles */}
        <SectionLabel>Options</SectionLabel>
        <View style={{
          backgroundColor: COLORS.cardBg, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.cardBorder,
          overflow: 'hidden',
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: SPACING.md, borderBottomWidth: 1, borderBottomColor: COLORS.cardBorder }}>
            <Text style={{ color: COLORS.white, fontSize: 15 }}>Featured Event</Text>
            <Switch
              value={eventForm.is_featured}
              onValueChange={(v: boolean) => updateField('is_featured', v)}
              trackColor={{ false: COLORS.inputBg, true: COLORS.warning + '80' }}
              thumbColor={eventForm.is_featured ? COLORS.warning : COLORS.textMuted}
            />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: SPACING.md }}>
            <Text style={{ color: COLORS.white, fontSize: 15 }}>Members Only</Text>
            <Switch
              value={eventForm.is_members_only}
              onValueChange={(v: boolean) => updateField('is_members_only', v)}
              trackColor={{ false: COLORS.inputBg, true: COLORS.purple + '80' }}
              thumbColor={eventForm.is_members_only ? COLORS.purple : COLORS.textMuted}
            />
          </View>
        </View>

        {/* Integrations */}
        <SectionLabel>Integrations (optional)</SectionLabel>
        <Input label="Eventbrite Event ID" value={eventForm.eventbrite_event_id} onChangeText={(v: string) => updateField('eventbrite_event_id', v)} placeholder="123456789" />
        <Input label="Humanitix Event ID" value={eventForm.humanitix_event_id} onChangeText={(v: string) => updateField('humanitix_event_id', v)} containerStyle={{ marginTop: SPACING.md }} placeholder="evt_abc123" />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}


function EventCard({ event, onPress, onEdit, onDelete, onSetTonight, onSyncEB, onSyncHX, past, highlight }: any) {
  const eventDate = new Date(event.date);
  return (
    <Card style={{ marginBottom: SPACING.md, padding: SPACING.md, opacity: past ? 0.7 : 1, borderColor: highlight ? COLORS.warning : undefined, borderWidth: highlight ? 1.5 : undefined }}>
      <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
          {/* Thumbnail with date overlay */}
          <View style={{ width: 64, height: 64, borderRadius: RADIUS.sm, overflow: 'hidden', marginRight: SPACING.md, backgroundColor: COLORS.primary + '20' }}>
            {event.image_url ? (
              <ImageBackground source={{ uri: event.image_url }} style={{ width: 64, height: 64, justifyContent: 'flex-end' }} resizeMode="cover">
                <View style={{ backgroundColor: 'rgba(0,0,0,0.45)', paddingVertical: 1, alignItems: 'center' }}>
                  <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 9, fontWeight: '700' }}>{format(eventDate, 'MMM d')}</Text>
                </View>
              </ImageBackground>
            ) : (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: COLORS.primary, fontSize: 16, fontWeight: '800' }}>{format(eventDate, 'd')}</Text>
                <Text style={{ color: COLORS.textMuted, fontSize: 9, fontWeight: '600', textTransform: 'uppercase' }}>{format(eventDate, 'MMM')}</Text>
              </View>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: 'bold' }} numberOfLines={2}>{event.title}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: SPACING.xs }}>
              <Icon name="calendar" size={12} color={COLORS.textSecondary} style={{ marginRight: 4 }} />
              <Text style={{ color: COLORS.textSecondary, fontSize: 12 }}>
                {format(eventDate, "MMM d, yyyy 'at' h:mm a")}
                {event.end_date ? ` – ${format(new Date(event.end_date), 'h:mm a')}` : ''}
              </Text>
            </View>
            {event.location && (
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                <Icon name="location" size={12} color={COLORS.textMuted} style={{ marginRight: 4 }} />
                <Text style={{ color: COLORS.textMuted, fontSize: 12 }} numberOfLines={1}>{event.location}</Text>
              </View>
            )}
            <View style={{ flexDirection: 'row', gap: SPACING.xs, marginTop: SPACING.sm, flexWrap: 'wrap' }}>
              <Badge color={event.event_type === 'marquee' ? COLORS.purple : COLORS.primary}>{event.event_type?.replace('_', ' ')}</Badge>
              {event.is_tonight_list && <Badge color={COLORS.warning}><View style={{ flexDirection: 'row', alignItems: 'center' }}><Icon name="star" size={12} color={COLORS.white} style={{ marginRight: 2 }} /><Text style={{ color: COLORS.white }}>Tonight</Text></View></Badge>}
              {event.is_featured && <Badge color={COLORS.orange}>Featured</Badge>}
              {event.is_members_only && <Badge color={COLORS.purple}>Members Only</Badge>}
              {(event.eventbrite_id || event.eventbrite_event_id) && <Badge color={COLORS.orange}>Eventbrite</Badge>}
              {(event.humanitix_id || event.humanitix_event_id) && <Badge color={COLORS.cyan}>Humanitix</Badge>}
              {event.category && <Badge color={COLORS.blue}>{event.category}</Badge>}
            </View>
          </View>
          <TouchableOpacity onPress={onEdit} style={{ padding: 4 }}>
            <Icon name="edit" size={16} color={COLORS.secondary} />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
      <View style={{ flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.md, flexWrap: 'wrap' }}>
        {onSetTonight && !event.is_tonight_list && <Button title="Set Tonight" size="sm" variant="outline" onPress={onSetTonight} />}
        {onSyncEB && <Button title="Sync EB" size="sm" variant="outline" onPress={onSyncEB} />}
        {onSyncHX && <Button title="Sync HX" size="sm" variant="outline" onPress={onSyncHX} />}
        <Button title="Edit" size="sm" variant="outline" onPress={onEdit} />
        <Button title="Delete" size="sm" variant="danger" onPress={onDelete} />
      </View>
    </Card>
  );
}

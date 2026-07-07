import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, Modal } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../api/supabase';
import { useAuth } from '../lib/AuthContext';
import { COLORS, SPACING, RADIUS } from '../lib/theme';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { KeyboardModalOverlay } from '../components/ui/KeyboardSheet';
import { HeaderBack, SearchBar, StatsCard, LoadingScreen } from '../components/ui/Common';
import { Icon } from '../components/ui/Icon';

const EMPTY_FORM = {
  name: '', address: '', city: '', state: '', zip_code: '',
  capacity: '', description: '', contact_info: '', contact_email: '',
  phone: '', website: '', parking_info: '', accessibility_info: '',
  is_active: true,
};

export default function StaffVenuesScreen({ navigation, route }: any) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingVenue, setEditingVenue] = useState<any>(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });

  useEffect(() => {
    if (route?.params?.openCreate) {
      setEditingVenue(null);
      setForm({ ...EMPTY_FORM });
      setShowForm(true);
      navigation.setParams({ openCreate: undefined });
    }
  }, [route?.params?.openCreate]);

  const { data: venues = [], isLoading } = useQuery({
    queryKey: ['venues'],
    queryFn: async () => { const { data, error } = await supabase.from('venues').select('*'); if (error) throw error; return data ?? []; },
    enabled: !!user,
  });

  const { data: events = [] } = useQuery({
    queryKey: ['events'],
    queryFn: async () => { const { data, error } = await supabase.from('events').select('*'); if (error) throw error; return data ?? []; },
    enabled: !!user,
  });

  const saveMutation = useMutation({
    mutationFn: async (data: any) => {
      const payload = { ...data };
      if (payload.capacity) payload.capacity = parseInt(payload.capacity, 10);
      if (editingVenue) {
        const { error } = await supabase.from('venues').update(payload).eq('id', editingVenue.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('venues').insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['venues'] });
      setShowForm(false);
      setEditingVenue(null);
      setForm({ ...EMPTY_FORM });
      Alert.alert(editingVenue ? 'Venue updated!' : 'Venue created!');
    },
    onError: (err: any) => Alert.alert('Error', err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from('venues').delete().eq('id', id); if (error) throw error; },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['venues'] });
      Alert.alert('Venue deleted');
    },
  });

  const openEdit = (venue: any) => {
    setEditingVenue(venue);
    setForm({
      name: venue.name || '',
      address: venue.address || '',
      city: venue.city || '',
      state: venue.state || '',
      zip_code: venue.zip_code || '',
      capacity: venue.capacity ? String(venue.capacity) : '',
      description: venue.description || '',
      contact_info: venue.contact_info || '',
      contact_email: venue.contact_email || '',
      phone: venue.phone || '',
      website: venue.website || '',
      parking_info: venue.parking_info || '',
      accessibility_info: venue.accessibility_info || '',
      is_active: venue.is_active !== false,
    });
    setShowForm(true);
  };

  if (isLoading) return <LoadingScreen message="Loading Venues..." />;

  const filteredVenues = venues.filter((v: any) =>
    !searchQuery || v.name?.toLowerCase().includes(searchQuery.toLowerCase()) || v.address?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Count events per venue
  const eventCounts: Record<string, number> = {};
  events.forEach((e: any) => { if (e.venue_id) eventCounts[e.venue_id] = (eventCounts[e.venue_id] || 0) + 1; });

  const updateField = (key: string, val: any) => setForm((f) => ({ ...f, [key]: val }));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: COLORS.background }} contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100 }}>
      <HeaderBack title="Venue Management" onBack={() => navigation.goBack()} />

      <View style={{ flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.lg }}>
        <StatsCard title="Venues" value={venues.length} color={COLORS.primary} />
        <StatsCard title="Active" value={venues.filter((v: any) => v.is_active !== false).length} color={COLORS.success} />
      </View>

      <Button title="+ Add Venue" onPress={() => { setEditingVenue(null); setForm({ ...EMPTY_FORM }); setShowForm(true); }} style={{ marginBottom: SPACING.lg }} />
      <SearchBar value={searchQuery} onChangeText={setSearchQuery} placeholder="Search venues..." />

      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: SPACING.lg, marginBottom: SPACING.md }}>
        <Icon name="location" size={18} color={COLORS.white} style={{ marginRight: SPACING.xs }} />
        <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: 'bold' }}>Venues ({filteredVenues.length})</Text>
      </View>

      {filteredVenues.length === 0 ? (
        <Card style={{ padding: SPACING.xl, alignItems: 'center' }}>
          <Icon name="location" size={48} color={COLORS.textSecondary} />
          <Text style={{ color: COLORS.white, fontSize: 16, marginTop: SPACING.md }}>No venues yet</Text>
        </Card>
      ) : (
        filteredVenues.map((venue: any) => (
          <Card key={venue.id} style={{ marginBottom: SPACING.md, padding: SPACING.lg, opacity: venue.is_active === false ? 0.5 : 1 }}>
            <TouchableOpacity onPress={() => openEdit(venue)} activeOpacity={0.7}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: 'bold' }}>{venue.name}</Text>
                  {venue.address && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: SPACING.xs }}>
                      <Icon name="location" size={13} color={COLORS.textSecondary} style={{ marginRight: 3 }} />
                      <Text style={{ color: COLORS.textSecondary, fontSize: 13 }}>
                        {venue.address}{venue.city ? `, ${venue.city}` : ''}{venue.state ? `, ${venue.state}` : ''}
                      </Text>
                    </View>
                  )}
                  {venue.capacity && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                      <Icon name="people" size={12} color={COLORS.textMuted} style={{ marginRight: 3 }} />
                      <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>Capacity: {venue.capacity}</Text>
                    </View>
                  )}
                  {venue.description && (
                    <Text style={{ color: COLORS.textMuted, fontSize: 12, marginTop: SPACING.sm }} numberOfLines={2}>{venue.description}</Text>
                  )}
                  <View style={{ flexDirection: 'row', gap: SPACING.xs, marginTop: SPACING.sm }}>
                    <Badge color={venue.is_active !== false ? COLORS.success : COLORS.textMuted}>
                      {venue.is_active !== false ? 'Active' : 'Inactive'}
                    </Badge>
                    {eventCounts[venue.id] && (
                      <Badge color={COLORS.blue}>{eventCounts[venue.id]} events</Badge>
                    )}
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: SPACING.xs }}>
                  <TouchableOpacity onPress={() => openEdit(venue)} style={{ padding: 4 }}>
                    <Icon name="edit" size={16} color={COLORS.secondary} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => Alert.alert('Delete Venue', `Delete "${venue.name}"?`, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => deleteMutation.mutate(venue.id) },
                  ])} style={{ padding: 4 }}>
                    <Icon name="delete" size={16} color={COLORS.error} />
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableOpacity>
          </Card>
        ))
      )}

      {/* Add/Edit Venue Modal */}
      <Modal visible={showForm} animationType="slide" transparent>
        <KeyboardModalOverlay style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', padding: SPACING.lg }}>
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
            <Card style={{ padding: SPACING.xl }}>
              <Text style={{ color: COLORS.white, fontSize: 20, fontWeight: 'bold', marginBottom: SPACING.lg }}>
                {editingVenue ? 'Edit Venue' : 'Add Venue'}
              </Text>

              <Input label="Venue Name *" value={form.name} onChangeText={(v: string) => updateField('name', v)} />
              <Input label="Street Address" value={form.address} onChangeText={(v: string) => updateField('address', v)} containerStyle={{ marginTop: SPACING.md }} />
              <View style={{ flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.md }}>
                <Input label="City" value={form.city} onChangeText={(v: string) => updateField('city', v)} containerStyle={{ flex: 2 }} />
                <Input label="State" value={form.state} onChangeText={(v: string) => updateField('state', v)} containerStyle={{ flex: 1 }} />
                <Input label="Zip" value={form.zip_code} onChangeText={(v: string) => updateField('zip_code', v)} keyboardType="number-pad" containerStyle={{ flex: 1 }} />
              </View>
              <Input label="Capacity" value={form.capacity} onChangeText={(v: string) => updateField('capacity', v)} keyboardType="number-pad" containerStyle={{ marginTop: SPACING.md }} />
              <Input label="Description" value={form.description} onChangeText={(v: string) => updateField('description', v)} multiline containerStyle={{ marginTop: SPACING.md }} />
              <Input label="Contact Name" value={form.contact_info} onChangeText={(v: string) => updateField('contact_info', v)} containerStyle={{ marginTop: SPACING.md }} />
              <Input label="Contact Email" value={form.contact_email} onChangeText={(v: string) => updateField('contact_email', v)} keyboardType="email-address" autoCapitalize="none" containerStyle={{ marginTop: SPACING.md }} />
              <Input label="Phone" value={form.phone} onChangeText={(v: string) => updateField('phone', v)} keyboardType="phone-pad" containerStyle={{ marginTop: SPACING.md }} />
              <Input label="Website" value={form.website} onChangeText={(v: string) => updateField('website', v)} autoCapitalize="none" containerStyle={{ marginTop: SPACING.md }} />
              <Input label="Parking Info" value={form.parking_info} onChangeText={(v: string) => updateField('parking_info', v)} multiline containerStyle={{ marginTop: SPACING.md }} />
              <Input label="Accessibility Info" value={form.accessibility_info} onChangeText={(v: string) => updateField('accessibility_info', v)} multiline containerStyle={{ marginTop: SPACING.md }} />

              {/* Active toggle */}
              <TouchableOpacity
                onPress={() => updateField('is_active', !form.is_active)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: SPACING.lg }}
              >
                <View style={{
                  width: 22, height: 22, borderRadius: 4, borderWidth: 2,
                  borderColor: form.is_active ? COLORS.success : COLORS.textMuted,
                  backgroundColor: form.is_active ? COLORS.success : 'transparent',
                  alignItems: 'center', justifyContent: 'center',
                }}>
                  {form.is_active && <Text style={{ color: COLORS.white, fontWeight: 'bold', fontSize: 12 }}>✓</Text>}
                </View>
                <Text style={{ color: COLORS.white, fontSize: 14 }}>Active Venue</Text>
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.xl }}>
                <Button title="Cancel" variant="outline" onPress={() => { setShowForm(false); setEditingVenue(null); }} style={{ flex: 1 }} />
                <Button
                  title={editingVenue ? 'Update' : 'Create'}
                  onPress={() => {
                    if (!form.name) { Alert.alert('Error', 'Venue name required'); return; }
                    saveMutation.mutate(form);
                  }}
                  loading={saveMutation.isPending}
                  style={{ flex: 1 }}
                />
              </View>
            </Card>
          </ScrollView>
        </KeyboardModalOverlay>
      </Modal>
    </ScrollView>
  );
}

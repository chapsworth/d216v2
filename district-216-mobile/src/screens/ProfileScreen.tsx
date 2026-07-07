import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, Linking, RefreshControl, ActivityIndicator } from 'react-native';
import { useAuth } from '../lib/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../api/supabase';
import { COLORS, SPACING, RADIUS } from '../lib/theme';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { TabBar, EmptyState } from '../components/ui/Common';
import { Icon } from '../components/ui/Icon';
import { format } from 'date-fns';

export default function ProfileScreen({ navigation }: any) {
  const { user, isAuthenticated, isLoadingAuth, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');

  const { data: member, refetch: refetchMember, isRefetching } = useQuery({
    queryKey: ['my-member', user?.email],
    queryFn: async () => { const { data, error } = await supabase.from('members').select('*').eq('email', user?.email ?? '').limit(1); if (error) throw error; return data?.[0] || null; },
    enabled: !!user?.email,
    select: (data: any[]) => data[0] || null,
  });

  const { data: orders = [], refetch: refetchOrders } = useQuery({
    queryKey: ['my-orders', user?.email],
    queryFn: async () => { const { data, error } = await supabase.from('orders').select('*').eq('user_email', user?.email ?? ''); if (error) throw error; return data ?? []; },
    enabled: !!user?.email,
  });

  // ProfileScreen is only ever rendered when authenticated (App.tsx auth gate
  // routes unauthenticated users to LoginScreen). The legacy sign-in branch
  // that lived here was removed as dead code.

  const tierColors: Record<string, string> = {
    online: COLORS.tierOnline,
    tdh: COLORS.tierTDH,
    marquee: COLORS.tierMarquee,
    business: COLORS.tierBusiness,
  };

  const tierLabels: Record<string, string> = {
    online: 'Online',
    tdh: 'The District House',
    marquee: 'Marquee',
    business: 'Business',
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      contentContainerStyle={{ padding: SPACING.lg, paddingBottom: 100 }}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetchMember(); refetchOrders(); }} tintColor={COLORS.primary} />}
    >
      <Text style={{ color: COLORS.white, fontSize: 28, fontWeight: 'bold', marginBottom: SPACING.lg }}>
        Profile
      </Text>

      {/* User Info Card */}
      <Card variant="highlighted" style={{ marginBottom: SPACING.lg }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: COLORS.white, fontSize: 22, fontWeight: 'bold' }}>
              {user?.full_name || 'User'}
            </Text>
            <Text style={{ color: COLORS.textSecondary, fontSize: 14, marginTop: SPACING.xs }}>
              {user?.email}
            </Text>
            {member?.membership_tier && (
              <Badge color={tierColors[member.membership_tier] || COLORS.primary} style={{ marginTop: SPACING.md }}>
                {tierLabels[member.membership_tier] || member.membership_tier} Member
              </Badge>
            )}
          </View>
          {user?.role === 'admin' && <Badge color={COLORS.warning}>Admin</Badge>}
        </View>
      </Card>

      {/* Member Stats */}
      {member && (
        <View style={{ flexDirection: 'row', gap: SPACING.md, marginBottom: SPACING.lg }}>
          <Card style={{ flex: 1 }}>
            <Text style={{ color: COLORS.textSecondary, fontSize: 12 }}>Guests Remaining</Text>
            <Text style={{ color: COLORS.white, fontSize: 24, fontWeight: 'bold' }}>
              {member.guests_remaining || 0}
            </Text>
            <Text style={{ color: COLORS.textMuted, fontSize: 11 }}>
              of {member.annual_guest_allowance || 0}
            </Text>
          </Card>
          <Card style={{ flex: 1 }}>
            <Text style={{ color: COLORS.textSecondary, fontSize: 12 }}>Orders</Text>
            <Text style={{ color: COLORS.white, fontSize: 24, fontWeight: 'bold' }}>
              {orders.length}
            </Text>
          </Card>
        </View>
      )}

      <TabBar
        tabs={[
          { key: 'dashboard', label: 'Dashboard' },
          { key: 'orders', label: 'Orders', count: orders.length },
          { key: 'settings', label: 'Settings' },
        ]}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />

      {activeTab === 'dashboard' && (
        <View>
          {/* Admin Quick Access */}
          {user?.role === 'admin' && (
            <View style={{ marginBottom: SPACING.lg }}>
              <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: '600', marginBottom: SPACING.md }}>
                Staff Access
              </Text>
              <Button
                title="Open Staff Dashboard"
                onPress={() => navigation.navigate('MainTabs', { screen: 'Dashboard' })}
                fullWidth
                style={{ marginBottom: SPACING.sm }}
              />
              <Button
                title="Admin Dashboard"
                onPress={() => navigation.navigate('Admin')}
                variant="outline"
                fullWidth
              />
            </View>
          )}

          {member?.joined_date && (
            <Card style={{ marginBottom: SPACING.md }}>
              <Text style={{ color: COLORS.textSecondary, fontSize: 13 }}>Member Since</Text>
              <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: '600' }}>
                {format(new Date(member.joined_date), 'MMMM d, yyyy')}
              </Text>
            </Card>
          )}

          {/* Circle.so profile card */}
          {member?.circle_so_id && (() => {
            const cp = member.circle_profile || {};
            const gs = cp.gamification_stats || {};
            const socials = [
              cp.website && { label: 'Website', url: cp.website },
              cp.twitter && { label: 'Twitter', url: cp.twitter },
              cp.instagram && { label: 'Instagram', url: cp.instagram },
              cp.linkedin && { label: 'LinkedIn', url: cp.linkedin },
              cp.facebook && { label: 'Facebook', url: cp.facebook },
            ].filter(Boolean) as { label: string; url: string }[];
            return (
              <Card style={{ marginBottom: SPACING.md, borderColor: COLORS.cyan + '40', borderWidth: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.sm }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.cyan, marginRight: 6 }} />
                  <Text style={{ color: COLORS.white, fontWeight: '700', fontSize: 14 }}>Circle.so</Text>
                  <TouchableOpacity
                    onPress={() => Linking.openURL(cp.profile_url || 'https://community.district216.com')}
                    style={{ marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4 }}
                  >
                    <Text style={{ color: COLORS.cyan, fontSize: 11, fontWeight: '600' }}>Open profile</Text>
                    <Icon name="open-outline" size={12} color={COLORS.cyan} />
                  </TouchableOpacity>
                </View>

                {/* Stats grid */}
                <View style={{ flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.sm }}>
                  <View style={{ flex: 1, backgroundColor: COLORS.background, borderRadius: RADIUS.sm, padding: 8, alignItems: 'center' }}>
                    <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: '700' }}>{cp.posts_count ?? 0}</Text>
                    <Text style={{ color: COLORS.textMuted, fontSize: 9, textTransform: 'uppercase' }}>Posts</Text>
                  </View>
                  <View style={{ flex: 1, backgroundColor: COLORS.background, borderRadius: RADIUS.sm, padding: 8, alignItems: 'center' }}>
                    <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: '700' }}>{cp.comments_count ?? 0}</Text>
                    <Text style={{ color: COLORS.textMuted, fontSize: 9, textTransform: 'uppercase' }}>Comments</Text>
                  </View>
                  <View style={{ flex: 1, backgroundColor: COLORS.background, borderRadius: RADIUS.sm, padding: 8, alignItems: 'center' }}>
                    <Text style={{ color: COLORS.cyan, fontSize: 18, fontWeight: '700' }}>L{gs.current_level || 1}</Text>
                    <Text style={{ color: COLORS.textMuted, fontSize: 9, textTransform: 'uppercase' }}>Level</Text>
                  </View>
                  <View style={{ flex: 1, backgroundColor: COLORS.background, borderRadius: RADIUS.sm, padding: 8, alignItems: 'center' }}>
                    <Text style={{ color: COLORS.warning, fontSize: 18, fontWeight: '700' }}>{gs.total_points ?? 0}</Text>
                    <Text style={{ color: COLORS.textMuted, fontSize: 9, textTransform: 'uppercase' }}>Points</Text>
                  </View>
                </View>

                {/* Profile fields */}
                {cp.headline ? <Text style={{ color: COLORS.cyan, fontSize: 13, marginBottom: 2 }}>{cp.headline}</Text> : null}
                {cp.location ? <Text style={{ color: COLORS.textSecondary, fontSize: 12 }}>📍 {cp.location}</Text> : null}
                {(cp.profession || cp.company) ? (
                  <Text style={{ color: COLORS.textSecondary, fontSize: 12 }}>
                    {[cp.profession, cp.company].filter(Boolean).join(' · ')}
                  </Text>
                ) : null}

                {socials.length > 0 ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: SPACING.sm }}>
                    {socials.map(s => (
                      <TouchableOpacity
                        key={s.label}
                        onPress={() => Linking.openURL(s.url)}
                        style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, backgroundColor: COLORS.cyan + '15', borderWidth: 1, borderColor: COLORS.cyan + '30' }}
                      >
                        <Text style={{ color: COLORS.cyan, fontSize: 10, fontWeight: '600' }}>{s.label} ↗</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}

                {member.last_sync_date ? (
                  <Text style={{ color: COLORS.textMuted, fontSize: 9, marginTop: SPACING.sm }}>
                    Last synced {format(new Date(member.last_sync_date), 'MMM d, h:mm a')}
                  </Text>
                ) : null}
              </Card>
            );
          })()}
        </View>
      )}

      {activeTab === 'orders' && (
        <View>
          {orders.length === 0 ? (
            <EmptyState title="No orders yet" subtitle="Your order history will appear here" />
          ) : (
            orders.map((order: any) => (
              <Card key={order.id} style={{ marginBottom: SPACING.md }}>
                <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: '600' }}>Order #{order.id}</Text>
                <Text style={{ color: COLORS.textSecondary, fontSize: 13, marginTop: SPACING.xs }}>
                  {order.created_date ? format(new Date(order.created_date), 'MMM d, yyyy') : ''}
                </Text>
                {order.total && (
                  <Text style={{ color: COLORS.primary, fontSize: 16, fontWeight: 'bold', marginTop: SPACING.sm }}>
                    ${order.total}
                  </Text>
                )}
              </Card>
            ))
          )}
        </View>
      )}

      {activeTab === 'settings' && (
        <View>
          <Button
            title="Sign Out"
            onPress={() => {
              Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Sign Out', style: 'destructive', onPress: () => logout() },
              ]);
            }}
            variant="danger"
            fullWidth
          />
        </View>
      )}
    </ScrollView>
  );
}

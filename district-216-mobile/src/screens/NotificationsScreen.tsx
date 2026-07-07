import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, RefreshControl,
  Alert, Switch, ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SPACING, RADIUS, SHADOWS } from '../lib/theme';
import { useNotifications, useNotificationPreferences } from '../hooks/useNotifications';
import { formatDistanceToNow } from 'date-fns';
import { htmlToPlainText } from '../utils';

const TYPE_ICONS: Record<string, string> = {
  event: 'calendar',
  rsvp: 'checkmark-circle',
  membership: 'star',
  community: 'people',
  message: 'chatbubble',
  volunteer: 'hand-left',
  volunteer_message: 'hand-left',
  system: 'notifications',
};

const TYPE_COLORS: Record<string, string> = {
  event: COLORS.cyan,
  rsvp: COLORS.green,
  membership: COLORS.purple,
  community: COLORS.orange,
  message: COLORS.secondary,
  volunteer: COLORS.pink,
  volunteer_message: COLORS.pink,
  system: COLORS.yellow,
};

type TabKey = 'all' | 'unread' | 'settings';

export default function NotificationsScreen() {
  const navigation = useNavigation<any>();
  const [activeTab, setActiveTab] = useState<TabKey>('all');
  const {
    notifications, unread, unreadCount, isLoading, refetch,
    markAsRead, markAllAsRead, deleteNotification, clearAll,
  } = useNotifications(100);
  const { prefs, updatePrefs } = useNotificationPreferences();

  const displayList = activeTab === 'unread' ? unread : notifications;

  const handlePress = (notif: any) => {
    if (!notif.is_read) markAsRead.mutate(notif.id);
    // Navigate based on action_url
    const url = notif.action_url;
    if (url === '/Events') navigation.navigate('MainTabs', { screen: 'Events' });
    else if (url === '/Profile') navigation.navigate('MainTabs', { screen: 'Profile' });
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete Notification', 'Remove this notification?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteNotification.mutate(id) },
    ]);
  };

  const handleClearAll = () => {
    Alert.alert('Clear All', 'Remove all notifications?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear All', style: 'destructive', onPress: () => clearAll.mutate() },
    ]);
  };

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      {/* Header */}
      <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, paddingBottom: SPACING.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: COLORS.white, fontSize: 28, fontWeight: 'bold' }}>Notifications</Text>
          <View style={{ flexDirection: 'row', gap: SPACING.sm }}>
            {unreadCount > 0 && (
              <TouchableOpacity
                onPress={() => markAllAsRead.mutate()}
                style={{ backgroundColor: 'rgba(50,16,252,0.2)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.pill }}
              >
                <Text style={{ color: COLORS.secondary, fontSize: 12, fontWeight: '600' }}>Mark all read</Text>
              </TouchableOpacity>
            )}
            {notifications.length > 0 && (
              <TouchableOpacity
                onPress={handleClearAll}
                style={{ backgroundColor: 'rgba(239,68,68,0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.pill }}
              >
                <Text style={{ color: COLORS.error, fontSize: 12, fontWeight: '600' }}>Clear</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      {/* Tabs */}
      <View style={{ flexDirection: 'row', paddingHorizontal: SPACING.lg, marginBottom: SPACING.md, gap: SPACING.sm }}>
        {(['all', 'unread', 'settings'] as TabKey[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            onPress={() => setActiveTab(tab)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: RADIUS.pill,
              backgroundColor: activeTab === tab ? COLORS.primary : 'rgba(50,16,252,0.15)',
              borderWidth: 1,
              borderColor: activeTab === tab ? COLORS.primary : 'rgba(114,124,255,0.25)',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <Text style={{
              color: activeTab === tab ? '#fff' : COLORS.textSecondary,
              fontSize: 13,
              fontWeight: activeTab === tab ? '700' : '500',
            }}>
              {tab === 'all' ? 'All' : tab === 'unread' ? 'Unread' : 'Settings'}
            </Text>
            {tab === 'unread' && unreadCount > 0 && (
              <View style={{ backgroundColor: COLORS.error, borderRadius: 10, minWidth: 18, height: 18, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 }}>
                <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </View>

      {activeTab === 'settings' ? (
        <NotificationSettings prefs={prefs} updatePrefs={updatePrefs} />
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: SPACING.lg, paddingBottom: 100 }}
          refreshControl={<RefreshControl refreshing={false} onRefresh={refetch} tintColor={COLORS.primary} />}
        >
          {displayList.length === 0 ? (
            <View style={{ alignItems: 'center', paddingTop: 60 }}>
              <Ionicons name="notifications-off-outline" size={56} color={COLORS.textMuted} />
              <Text style={{ color: COLORS.textSecondary, fontSize: 16, marginTop: SPACING.md }}>
                {activeTab === 'unread' ? 'All caught up!' : 'No notifications yet'}
              </Text>
              <Text style={{ color: COLORS.textMuted, fontSize: 13, marginTop: 4 }}>
                {activeTab === 'unread' ? 'You have no unread notifications' : 'Notifications will appear here'}
              </Text>
            </View>
          ) : (
            displayList.map((notif: any) => (
              <NotificationCard
                key={notif.id}
                notification={notif}
                onPress={handlePress}
                onDelete={handleDelete}
              />
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

// ── Notification Card ────────────────────────────────────────
function NotificationCard({ notification, onPress, onDelete }: {
  notification: any;
  onPress: (n: any) => void;
  onDelete: (id: string) => void;
}) {
  const iconName = TYPE_ICONS[notification.type] || 'notifications';
  const iconColor = TYPE_COLORS[notification.type] || COLORS.secondary;
  const isUnread = !notification.is_read;

  let timeAgo = '';
  try {
    timeAgo = formatDistanceToNow(new Date(notification.created_date), { addSuffix: true });
  } catch { timeAgo = ''; }

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={() => onPress(notification)}
      onLongPress={() => onDelete(notification.id)}
      style={{
        flexDirection: 'row',
        padding: SPACING.md,
        marginBottom: SPACING.sm,
        borderRadius: RADIUS.lg,
        backgroundColor: isUnread ? 'rgba(50,16,252,0.15)' : COLORS.cardBg,
        borderWidth: 1,
        borderColor: isUnread ? 'rgba(50,16,252,0.4)' : COLORS.cardBorder,
        ...SHADOWS.sm,
      }}
    >
      {/* Icon */}
      <View style={{
        width: 40, height: 40, borderRadius: 20,
        backgroundColor: `${iconColor}20`,
        justifyContent: 'center', alignItems: 'center',
        marginRight: SPACING.md,
      }}>
        <Ionicons name={iconName as any} size={20} color={iconColor} />
      </View>

      {/* Content */}
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {isUnread && (
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary }} />
          )}
          <Text style={{ color: COLORS.white, fontSize: 14, fontWeight: isUnread ? '700' : '500', flex: 1 }} numberOfLines={1}>
            {notification.title}
          </Text>
        </View>
        <Text style={{ color: COLORS.textMuted, fontSize: 13, marginTop: 2, lineHeight: 18 }} numberOfLines={2}>
          {htmlToPlainText(notification.message)}
        </Text>
        <Text style={{ color: COLORS.textMuted, fontSize: 11, marginTop: 4, opacity: 0.7 }}>
          {timeAgo}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

// ── Notification Settings ────────────────────────────────────
function NotificationSettings({ prefs, updatePrefs }: { prefs: any; updatePrefs: any }) {
  const toggle = (key: string) => {
    updatePrefs.mutate({ [key]: prefs ? !prefs[key] : false });
  };

  const SettingRow = ({ label, description, value, onToggle }: any) => (
    <View style={{
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingVertical: SPACING.md, borderBottomWidth: 1, borderBottomColor: COLORS.cardBorder,
    }}>
      <View style={{ flex: 1, marginRight: SPACING.md }}>
        <Text style={{ color: COLORS.white, fontSize: 15, fontWeight: '500' }}>{label}</Text>
        {description && (
          <Text style={{ color: COLORS.textMuted, fontSize: 12, marginTop: 2 }}>{description}</Text>
        )}
      </View>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{ false: 'rgba(50,16,252,0.2)', true: COLORS.primary }}
        thumbColor="#fff"
      />
    </View>
  );

  const defaults = {
    email_enabled: true, push_enabled: true, in_app_enabled: true,
    events_enabled: true, rsvp_enabled: true, membership_enabled: true,
    community_enabled: true, volunteer_enabled: true, system_enabled: true,
  };
  const p = { ...defaults, ...prefs };

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: SPACING.lg, paddingBottom: 100 }}>
      {/* Channels */}
      <Text style={{ color: COLORS.secondary, fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', marginBottom: SPACING.sm, marginTop: SPACING.md }}>
        Notification Channels
      </Text>
      <View style={{ backgroundColor: COLORS.cardBg, borderRadius: RADIUS.lg, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.cardBorder, marginBottom: SPACING.lg }}>
        <SettingRow label="In-App Notifications" description="Show notifications inside the app" value={p.in_app_enabled} onToggle={() => toggle('in_app_enabled')} />
        <SettingRow label="Push Notifications" description="Receive push alerts on your device" value={p.push_enabled} onToggle={() => toggle('push_enabled')} />
        <SettingRow label="Email Notifications" description="Receive notification emails" value={p.email_enabled} onToggle={() => toggle('email_enabled')} />
      </View>

      {/* Categories */}
      <Text style={{ color: COLORS.secondary, fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', marginBottom: SPACING.sm }}>
        Notification Categories
      </Text>
      <View style={{ backgroundColor: COLORS.cardBg, borderRadius: RADIUS.lg, padding: SPACING.md, borderWidth: 1, borderColor: COLORS.cardBorder }}>
        <SettingRow label="Events" description="New events, reminders, updates" value={p.events_enabled} onToggle={() => toggle('events_enabled')} />
        <SettingRow label="RSVPs" description="Confirmations, waitlist updates" value={p.rsvp_enabled} onToggle={() => toggle('rsvp_enabled')} />
        <SettingRow label="Membership" description="Subscription status, renewals" value={p.membership_enabled} onToggle={() => toggle('membership_enabled')} />
        <SettingRow label="Community" description="Messages, mentions, thread invites" value={p.community_enabled} onToggle={() => toggle('community_enabled')} />
        <SettingRow label="Volunteer" description="Assignments, shift reminders" value={p.volunteer_enabled} onToggle={() => toggle('volunteer_enabled')} />
        <SettingRow label="System" description="Announcements, maintenance, updates" value={p.system_enabled} onToggle={() => toggle('system_enabled')} />
      </View>
    </ScrollView>
  );
}

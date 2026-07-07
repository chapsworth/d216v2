import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, FlatList, StyleSheet,
} from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../api/supabase';
import { useAuth } from '../lib/AuthContext';
import { COLORS, SPACING, RADIUS } from '../lib/theme';
import { HeaderBack } from '../components/ui/Common';
import { Icon } from '../components/ui/Icon';
import { format, isToday, isYesterday } from 'date-fns';

const CHANNELS = [
  { id: 'general', label: 'General', icon: 'chatbox', description: 'Team-wide announcements' },
  { id: 'events', label: 'Events', icon: 'calendar', description: 'Event coordination' },
  { id: 'volunteers', label: 'Volunteers', icon: 'people', description: 'Volunteer coordination' },
];

function formatMessageTime(ts: string) {
  const d = new Date(ts);
  if (isToday(d)) return format(d, 'h:mm a');
  if (isYesterday(d)) return `Yesterday ${format(d, 'h:mm a')}`;
  return format(d, 'MMM d, h:mm a');
}

type Message = {
  id: string;
  channel: string;
  content: string;
  author_name: string | null;
  author_email: string | null;
  created_at: string;
};

type ListItem =
  | { type: 'date'; label: string; id: string }
  | { type: 'message'; data: Message; id: string };

function buildItems(messages: Message[]): ListItem[] {
  const items: ListItem[] = [];
  let currentDate: string | null = null;
  for (const msg of messages) {
    const d = new Date(msg.created_at);
    const label = isToday(d) ? 'Today' : isYesterday(d) ? 'Yesterday' : format(d, 'MMMM d, yyyy');
    if (label !== currentDate) {
      items.push({ type: 'date', label, id: `date-${label}` });
      currentDate = label;
    }
    items.push({ type: 'message', data: msg, id: msg.id });
  }
  return items;
}

export default function StaffMessagesScreen({ navigation }: any) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [activeChannel, setActiveChannel] = useState('general');
  const [draft, setDraft] = useState('');
  const listRef = useRef<FlatList>(null);

  const { data: messages = [], isError } = useQuery({
    queryKey: ['staff-messages', activeChannel],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('staff_messages')
        .select('*')
        .eq('channel', activeChannel)
        .order('created_at', { ascending: true })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as Message[];
    },
    enabled: !!user,
  });

  // Realtime subscription
  useEffect(() => {
    const channel = supabase
      .channel(`staff-messages-${activeChannel}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'staff_messages', filter: `channel=eq.${activeChannel}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['staff-messages', activeChannel] });
        },
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [activeChannel, queryClient]);

  // Scroll to bottom when messages change
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => listRef.current?.scrollToEnd({ animated: false }), 100);
    }
  }, [messages.length]);

  const sendMutation = useMutation({
    mutationFn: async (content: string) => {
      const { error } = await supabase.from('staff_messages').insert({
        channel: activeChannel,
        content,
        author_name: (user as any)?.full_name || user?.email || 'Staff',
        author_email: user?.email || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setDraft('');
      queryClient.invalidateQueries({ queryKey: ['staff-messages', activeChannel] });
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    },
  });

  const handleSend = () => {
    const text = draft.trim();
    if (!text) return;
    sendMutation.mutate(text);
  };

  const items = buildItems(messages);

  const renderItem = useCallback(({ item }: { item: ListItem }) => {
    if (item.type === 'date') {
      return (
        <View style={styles.dateSeparator}>
          <View style={styles.dateLine} />
          <Text style={styles.dateLabel}>{item.label}</Text>
          <View style={styles.dateLine} />
        </View>
      );
    }
    const msg = item.data;
    const isMe = msg.author_email && msg.author_email === user?.email;
    const initials = (msg.author_name || '?')
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    return (
      <View style={[styles.messageRow, isMe && styles.messageRowMe]}>
        {!isMe && (
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
        )}
        <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleThem]}>
          {!isMe && (
            <Text style={styles.authorName}>{msg.author_name || 'Staff'}</Text>
          )}
          <Text style={styles.messageText}>{msg.content}</Text>
          <Text style={[styles.timestamp, isMe && styles.timestampMe]}>
            {formatMessageTime(msg.created_at)}
          </Text>
        </View>
      </View>
    );
  }, [user?.email]);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
      keyboardVerticalOffset={0}
    >
      <View style={styles.container}>
        <HeaderBack title="Staff Messages" onBack={() => navigation.goBack()} />

        {/* Channel tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.channelBar}
          contentContainerStyle={{ paddingHorizontal: SPACING.lg }}
        >
          {CHANNELS.map((ch) => (
            <TouchableOpacity
              key={ch.id}
              onPress={() => setActiveChannel(ch.id)}
              style={[styles.channelTab, activeChannel === ch.id && styles.channelTabActive]}
            >
              <Icon name={ch.icon} size={14} color={activeChannel === ch.id ? COLORS.white : COLORS.textMuted} style={{ marginRight: 5 }} />
              <Text style={[styles.channelLabel, activeChannel === ch.id && styles.channelLabelActive]}>
                {ch.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Messages */}
        {isError ? (
          <View style={styles.emptyState}>
            <Icon name="warning" size={32} color={COLORS.error} style={{ marginBottom: SPACING.sm }} />
            <Text style={styles.emptyText}>Failed to load messages</Text>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={items}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.messageList}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Icon name="chatbox-outline" size={40} color={COLORS.textMuted} style={{ marginBottom: SPACING.sm }} />
                <Text style={styles.emptyText}>No messages yet</Text>
                <Text style={styles.emptySubtext}>Be the first to say something</Text>
              </View>
            }
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          />
        )}

        {/* Composer */}
        <View style={styles.composer}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Message..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.input}
            multiline
            maxLength={1000}
            returnKeyType="default"
          />
          <TouchableOpacity
            onPress={handleSend}
            disabled={!draft.trim() || sendMutation.isPending}
            style={[styles.sendBtn, (!draft.trim() || sendMutation.isPending) && styles.sendBtnDisabled]}
          >
            <Icon name="send" size={20} color={COLORS.white} />
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  channelBar: {
    flexGrow: 0,
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBorder,
  },
  channelTab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    marginRight: 8,
  },
  channelTabActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  channelLabel: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '500',
  },
  channelLabelActive: {
    color: COLORS.white,
    fontWeight: '600',
  },
  messageList: {
    padding: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  dateSeparator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: SPACING.md,
  },
  dateLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  dateLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    paddingHorizontal: SPACING.sm,
    fontWeight: '600',
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: SPACING.sm,
  },
  messageRowMe: {
    justifyContent: 'flex-end',
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.primary + '50',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.xs,
    flexShrink: 0,
  },
  avatarText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '700',
  },
  bubble: {
    maxWidth: '75%',
    borderRadius: RADIUS.lg,
    padding: SPACING.sm,
    paddingHorizontal: SPACING.md,
  },
  bubbleThem: {
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderBottomLeftRadius: RADIUS.sm,
  },
  bubbleMe: {
    backgroundColor: COLORS.primary,
    borderBottomRightRadius: RADIUS.sm,
  },
  authorName: {
    color: COLORS.secondary,
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 2,
  },
  messageText: {
    color: COLORS.white,
    fontSize: 14,
    lineHeight: 20,
  },
  timestamp: {
    color: 'rgba(114,124,255,0.6)',
    fontSize: 10,
    marginTop: 3,
  },
  timestampMe: {
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'right',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '600',
  },
  emptySubtext: {
    color: COLORS.textMuted,
    fontSize: 13,
    marginTop: 4,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: SPACING.md,
    paddingBottom: Platform.OS === 'ios' ? SPACING.lg : SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.cardBorder,
    backgroundColor: COLORS.background,
    gap: SPACING.sm,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    color: COLORS.white,
    fontSize: 14,
    maxHeight: 120,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.4,
  },
});

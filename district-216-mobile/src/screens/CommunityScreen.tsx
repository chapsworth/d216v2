import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, Alert, ActivityIndicator,
} from 'react-native';
import { useQueryClient, useQuery, useMutation } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../api/supabase';
import { useAuth } from '../lib/AuthContext';
import { COLORS, SPACING, RADIUS } from '../lib/theme';
import { Card } from '../components/ui/Card';
import { formatDistanceToNow, format } from 'date-fns';

const CHANNELS = [
  { id: 'general', label: 'General' },
  { id: 'events', label: 'Events' },
  { id: 'research', label: 'Research' },
  { id: 'integration', label: 'Integration' },
  { id: 'local_meetups', label: 'Meetups' },
];

export default function CommunityScreen() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedChannel, setSelectedChannel] = useState('general');
  const [newMessage, setNewMessage] = useState('');
  const flatListRef = useRef<FlatList>(null);

  const isAdmin = user?.role === 'admin';

  // Fetch messages for selected channel
  const { data: messages = [], isLoading } = useQuery({
    queryKey: ['chat-messages', selectedChannel],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('channel', selectedChannel)
        .order('created_date', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  // Realtime subscription
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`chat-${selectedChannel}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'chat_messages',
        filter: `channel=eq.${selectedChannel}`,
      }, () => {
        queryClient.invalidateQueries({ queryKey: ['chat-messages', selectedChannel] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [selectedChannel, user, queryClient]);

  // Send message
  const sendMutation = useMutation({
    mutationFn: async (text: string) => {
      const { error } = await supabase.from('chat_messages').insert({
        message: text,
        user_email: user!.email,
        user_name: (user as any)?.full_name || user!.email,
        channel: selectedChannel,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat-messages', selectedChannel] });
      setNewMessage('');
    },
    onError: (err: any) => Alert.alert('Error', err.message),
  });

  // Delete message (admin only)
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('chat_messages').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat-messages', selectedChannel] });
    },
  });

  const handleSend = () => {
    const text = newMessage.trim();
    if (!text || !user) return;
    sendMutation.mutate(text);
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete Message', 'Remove this message?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteMutation.mutate(id) },
    ]);
  };

  // Not signed in
  if (!user) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center', padding: SPACING.xl }}>
        <Ionicons name="shield-outline" size={48} color={COLORS.secondary} style={{ marginBottom: SPACING.lg }} />
        <Text style={{ color: COLORS.white, fontSize: 22, fontWeight: 'bold', marginBottom: SPACING.sm, textAlign: 'center' }}>
          Members Only
        </Text>
        <Text style={{ color: COLORS.textMuted, fontSize: 14, textAlign: 'center' }}>
          Sign in to join the District 216 community chat.
        </Text>
      </View>
    );
  }

  const renderMessage = ({ item }: { item: any }) => {
    const initial = item.user_name?.charAt(0)?.toUpperCase() || '?';
    const timeStr = item.created_date
      ? format(new Date(item.created_date), 'h:mm a')
      : '';

    return (
      <View style={{
        flexDirection: 'row',
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.sm,
        gap: SPACING.md,
      }}>
        {/* Avatar */}
        <View style={{
          width: 36, height: 36, borderRadius: RADIUS.lg,
          backgroundColor: COLORS.primary + '40',
          alignItems: 'center', justifyContent: 'center',
        }}>
          <Text style={{ color: COLORS.white, fontSize: 14, fontWeight: 'bold' }}>{initial}</Text>
        </View>

        {/* Content */}
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: SPACING.sm }}>
            <Text style={{ color: COLORS.white, fontSize: 14, fontWeight: '600' }}>{item.user_name}</Text>
            <Text style={{ color: COLORS.textMuted, fontSize: 10 }}>{timeStr}</Text>
          </View>
          <Text style={{ color: 'rgba(255,255,255,0.55)', fontSize: 14, marginTop: 2, lineHeight: 20 }}>
            {item.message}
          </Text>
        </View>

        {/* Admin delete */}
        {isAdmin && (
          <TouchableOpacity
            onPress={() => handleDelete(item.id)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={{ justifyContent: 'center' }}
          >
            <Ionicons name="trash-outline" size={16} color="rgba(255,255,255,0.2)" />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
    >
      {/* Header */}
      <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, paddingBottom: SPACING.sm }}>
        <Text style={{ color: COLORS.secondary, fontSize: 12, fontWeight: '600', letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 4 }}>
          Connect
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING.sm }}>
          <Ionicons name="chatbubbles" size={24} color={COLORS.primary} />
          <Text style={{ color: COLORS.white, fontSize: 24, fontWeight: 'bold' }}>Community Chat</Text>
        </View>
      </View>

      {/* Channel Tabs */}
      <View style={{ paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm }}>
        <FlatList
          horizontal
          data={CHANNELS}
          keyExtractor={(c) => c.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: SPACING.sm }}
          renderItem={({ item: ch }) => {
            const active = ch.id === selectedChannel;
            return (
              <TouchableOpacity
                onPress={() => setSelectedChannel(ch.id)}
                style={{
                  paddingHorizontal: SPACING.md,
                  paddingVertical: SPACING.sm,
                  borderRadius: RADIUS.md,
                  backgroundColor: active ? COLORS.primary : 'rgba(255,255,255,0.04)',
                  borderWidth: active ? 0 : 1,
                  borderColor: 'rgba(255,255,255,0.06)',
                }}
              >
                <Text style={{
                  color: active ? COLORS.white : COLORS.textMuted,
                  fontSize: 13,
                  fontWeight: active ? '600' : '400',
                }}>
                  # {ch.label}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* Messages */}
      {isLoading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : messages.length === 0 ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: SPACING.xl }}>
          <Ionicons name="chatbubble-ellipses-outline" size={48} color={COLORS.secondary} style={{ marginBottom: SPACING.lg }} />
          <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: '600', marginBottom: 4 }}>No messages yet</Text>
          <Text style={{ color: COLORS.textMuted, fontSize: 14 }}>Start the conversation!</Text>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={renderMessage}
          inverted
          contentContainerStyle={{ paddingBottom: SPACING.md }}
        />
      )}

      {/* Message Input */}
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.md,
        gap: SPACING.sm,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.06)',
      }}>
        <TextInput
          value={newMessage}
          onChangeText={setNewMessage}
          placeholder="Type your message..."
          placeholderTextColor={COLORS.textMuted}
          returnKeyType="send"
          onSubmitEditing={handleSend}
          style={{
            flex: 1,
            backgroundColor: 'rgba(255,255,255,0.04)',
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.06)',
            borderRadius: RADIUS.lg,
            paddingHorizontal: SPACING.md,
            paddingVertical: 12,
            color: COLORS.white,
            fontSize: 15,
          }}
        />
        <TouchableOpacity
          onPress={handleSend}
          disabled={!newMessage.trim() || sendMutation.isPending}
          style={{
            width: 44, height: 44,
            borderRadius: RADIUS.lg,
            backgroundColor: COLORS.primary,
            alignItems: 'center', justifyContent: 'center',
            opacity: !newMessage.trim() || sendMutation.isPending ? 0.4 : 1,
          }}
        >
          <Ionicons name="send" size={18} color={COLORS.white} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

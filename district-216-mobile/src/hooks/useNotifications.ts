import { useEffect, useRef, useCallback } from 'react';
import { Platform, AppState } from 'react-native';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../api/supabase';
import { useAuth } from '../lib/AuthContext';

// ── Notification queries ─────────────────────────────────────
export function useNotifications(limit = 50) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: notifications = [], isLoading, refetch } = useQuery({
    queryKey: ['notifications', user?.email],
    queryFn: async () => {
      const { data, error } = await supabase.from('notifications').select('*').eq('user_email', user.email);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user?.email,
    refetchInterval: 30000,
  });

  // Sort client-side (desc by created_date)
  const sorted = [...notifications].sort((a: any, b: any) =>
    new Date(b.created_date).getTime() - new Date(a.created_date).getTime()
  ).slice(0, limit);

  const unreadCount = sorted.filter((n: any) => !n.is_read).length;
  const unread = sorted.filter((n: any) => !n.is_read);
  const read = sorted.filter((n: any) => n.is_read);

  // Realtime subscription
  useEffect(() => {
    if (!user?.email) return;

    const channel = supabase
      .channel('notifications-realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_email=eq.${user.email}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ['notifications'] });
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user?.email, queryClient]);

  // Refetch on app foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refetch();
    });
    return () => sub.remove();
  }, [refetch]);

  const markAsRead = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllAsRead = useMutation({
    mutationFn: async () => {
      const ids = unread.map((n: any) => n.id);
      if (ids.length === 0) return;
      const { error } = await supabase.from('notifications').update({ is_read: true }).in('id', ids);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const deleteNotification = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('notifications').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const clearAll = useMutation({
    mutationFn: async () => {
      const ids = sorted.map((n: any) => n.id);
      if (ids.length === 0) return;
      const { error } = await supabase.from('notifications').delete().in('id', ids);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  return {
    notifications: sorted,
    unread,
    read,
    unreadCount,
    isLoading,
    refetch,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearAll,
  };
}

// ── Notification preferences ─────────────────────────────────
export function useNotificationPreferences() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: prefs, isLoading } = useQuery({
    queryKey: ['notification-prefs', user?.email],
    queryFn: async () => {
      const { data, error } = await supabase.from('notification_preferences').select('*').eq('user_email', user.email).limit(1);
      if (error) throw error;
      return data?.[0] || null;
    },
    enabled: !!user?.email,
  });

  const updatePrefs = useMutation({
    mutationFn: async (updates: Record<string, any>) => {
      if (prefs?.id) {
        const { error } = await supabase.from('notification_preferences').update(updates).eq('id', prefs.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('notification_preferences').insert({ user_email: user.email, ...updates });
        if (error) throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notification-prefs'] }),
  });

  return { prefs, isLoading, updatePrefs };
}

// ── Push token registration ──────────────────────────────────
export function usePushTokenRegistration() {
  const { user } = useAuth();
  const registered = useRef(false);
  // Reset registration flag whenever the signed-in user changes so a new
  // user gets their own token mapping rather than inheriting the previous
  // one.
  useEffect(() => {
    registered.current = false;
  }, [user?.email]);
  const registerToken = useCallback(async (token: string) => {
    if (!user?.email || registered.current) return;

    try {
      // Check if token already exists
      const { data: existing } = await supabase.from('push_tokens').select('*').eq('token', token).limit(1);
      if (existing && existing.length > 0) {
        if (existing[0].user_email !== user.email) {
          await supabase.from('push_tokens').update({ user_email: user.email, active: true }).eq('id', existing[0].id);
        }
      } else {
        await supabase.from('push_tokens').insert({
          user_email: user.email,
          token,
          platform: Platform.OS as 'ios' | 'android',
          active: true,
        });
      }
      registered.current = true;
    } catch (e) {
      console.warn('Failed to register push token:', e);
    }
  }, [user?.email]);

  return { registerToken };
}

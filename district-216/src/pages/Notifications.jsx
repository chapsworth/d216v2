import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Bell, Calendar, Users, MessageCircle, Star, Check, Trash2, X, Settings, Inbox, BellOff, Shield } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { format, formatDistanceToNow } from "date-fns";
import { useNavigate, Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

const TABS = [
  { id: 'all', label: 'All', icon: Inbox },
  { id: 'unread', label: 'Unread', icon: Bell },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const TYPE_CONFIG = {
  event: { icon: Calendar, color: '#3210FC' },
  rsvp: { icon: Calendar, color: '#22c55e' },
  membership: { icon: Star, color: '#eab308' },
  community: { icon: Users, color: '#727CFF' },
  message: { icon: MessageCircle, color: '#06b6d4' },
  volunteer: { icon: Shield, color: '#f97316' },
  system: { icon: Bell, color: '#6b7280' },
};

export default function Notifications() {
  const [activeTab, setActiveTab] = useState('all');
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { user } = useAuth();

  const { data: notifications, isLoading } = useQuery({
    queryKey: ['notifications', user?.email],
    queryFn: async () => {
      const { data } = await supabase.from('notifications').select('*').eq('user_email', user.email).order('created_date', { ascending: false }).limit(100);
      return data || [];
    },
    initialData: [],
    enabled: !!user,
    refetchInterval: 30000,
  });

  const { data: preferences } = useQuery({
    queryKey: ['notification-prefs', user?.email],
    queryFn: async () => {
      if (!user) return null;
      const { data } = await supabase.from('notification_preferences').select('*').eq('user_email', user.email);
      const prefs = data || [];
      return prefs[0] || { in_app: true, push: true, email: true, events: true, rsvps: true, membership: true, community: true, volunteer: true, system: true };
    },
    enabled: !!user,
  });

  const markAsReadMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      const unread = notifications.filter(n => !n.is_read);
      await Promise.all(unread.map(async (n) => {
        const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', n.id);
        if (error) throw error;
      }));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const deleteNotificationMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('notifications').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const clearAllMutation = useMutation({
    mutationFn: async () => {
      await Promise.all(notifications.map(async (n) => {
        const { error } = await supabase.from('notifications').delete().eq('id', n.id);
        if (error) throw error;
      }));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const updatePrefMutation = useMutation({
    mutationFn: async (update) => {
      if (!preferences?.id) {
        const { data, error } = await supabase.from('notification_preferences').insert({ user_email: user.email, ...update }).select().single();
        if (error) throw error;
        return data;
      }
      const { data, error } = await supabase.from('notification_preferences').update(update).eq('id', preferences.id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notification-prefs'] }),
  });

  const unreadCount = notifications.filter(n => !n.is_read).length;
  const displayNotifications = activeTab === 'unread' ? notifications.filter(n => !n.is_read) : notifications;

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-4">
        <BellOff className="w-16 h-16 text-white/20 mb-4" />
        <h2 className="text-xl font-bold text-white mb-2">Sign in to view notifications</h2>
        <Link to={createPageUrl("Login")}>
          <Button className="bg-[#3210FC] text-white mt-4">Sign In</Button>
        </Link>
      </div>
    );
  }

  const handleNotificationClick = (notification) => {
    if (!notification.is_read) markAsReadMutation.mutate(notification.id);
    if (notification.action_url) navigate(notification.action_url);
  };

  return (
    <div className="d216-page-bottom d216-content-narrow mx-auto">
      {/* Header */}
      <div className="px-4 pt-6 pb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Notifications</h1>
          {unreadCount > 0 && <p className="text-[#727CFF] text-sm mt-1">{unreadCount} unread</p>}
        </div>
        <div className="flex gap-2">
          {unreadCount > 0 && (
            <Button size="sm" variant="ghost" onClick={() => markAllReadMutation.mutate()} className="text-[#727CFF] hover:text-white text-xs">
              <Check className="w-3.5 h-3.5 mr-1" /> Mark all read
            </Button>
          )}
          {notifications.length > 0 && activeTab !== 'settings' && (
            <Button size="sm" variant="ghost" onClick={() => { if (confirm('Clear all notifications?')) clearAllMutation.mutate(); }} className="text-red-400 hover:text-red-300 text-xs">
              <Trash2 className="w-3.5 h-3.5 mr-1" /> Clear
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="px-4 mb-4">
        <div className="flex bg-white/5 rounded-xl p-1 border border-white/10">
          {TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                activeTab === tab.id ? 'bg-[#3210FC] text-white shadow-lg shadow-[#3210FC]/30' : 'text-white/50 hover:text-white/70'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
              {tab.id === 'unread' && unreadCount > 0 && (
                <Badge className="bg-red-500 text-white h-5 min-w-[20px] flex items-center justify-center text-[10px] px-1">{unreadCount}</Badge>
              )}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {/* ==================== ALL / UNREAD TABS ==================== */}
        {(activeTab === 'all' || activeTab === 'unread') && (
          <motion.div key={activeTab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="px-4 space-y-2">
            {isLoading ? (
              <div className="py-16 text-center text-[#727CFF]">Loading...</div>
            ) : displayNotifications.length === 0 ? (
              <div className="py-16 text-center">
                <Bell className="w-16 h-16 text-white/10 mx-auto mb-4" />
                <p className="text-white/40 text-lg font-medium">
                  {activeTab === 'unread' ? 'All caught up!' : 'No notifications yet'}
                </p>
                <p className="text-white/20 text-sm mt-1">
                  {activeTab === 'unread' ? 'You have no unread notifications' : "We'll notify you about events, RSVPs, and community updates"}
                </p>
              </div>
            ) : (
              displayNotifications.map((notification, index) => {
                const config = TYPE_CONFIG[notification.type] || TYPE_CONFIG.system;
                const Icon = config.icon;
                return (
                  <motion.div
                    key={notification.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.03 }}
                  >
                    <Card
                      className={`d216-glass rounded-xl p-4 cursor-pointer transition-all duration-200 hover:bg-white/[0.06] ${
                        !notification.is_read ? 'border-l-2' : ''
                      }`}
                      style={!notification.is_read ? { borderLeftColor: config.color } : {}}
                      onClick={() => handleNotificationClick(notification)}
                    >
                      <div className="flex gap-3">
                        <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${config.color}20` }}>
                          <Icon className="w-5 h-5" style={{ color: config.color }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className={`text-sm font-medium ${!notification.is_read ? 'text-white' : 'text-white/70'}`}>
                              {notification.title}
                            </h4>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={(e) => { e.stopPropagation(); deleteNotificationMutation.mutate(notification.id); }}
                              className="text-white/20 hover:text-red-400 h-6 w-6 flex-shrink-0"
                            >
                              <X className="w-3 h-3" />
                            </Button>
                          </div>
                          <p className="text-sm text-[#727CFF] mt-0.5">{notification.message}</p>
                          <p className="text-xs text-white/20 mt-2">
                            {formatDistanceToNow(new Date(notification.created_date), { addSuffix: true })}
                          </p>
                        </div>
                        {!notification.is_read && (
                          <div className="w-2 h-2 rounded-full flex-shrink-0 mt-2" style={{ backgroundColor: config.color }} />
                        )}
                      </div>
                    </Card>
                  </motion.div>
                );
              })
            )}
          </motion.div>
        )}

        {/* ==================== SETTINGS TAB ==================== */}
        {activeTab === 'settings' && (
          <motion.div key="settings" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="px-4 space-y-6">
            {/* Channels */}
            <div>
              <h3 className="text-white font-semibold mb-3">Notification Channels</h3>
              <Card className="d216-glass rounded-xl divide-y divide-white/5">
                {[
                  { key: 'in_app', label: 'In-App Notifications', desc: 'Show notifications inside the app' },
                  { key: 'push', label: 'Push Notifications', desc: 'Receive push notifications on your device' },
                  { key: 'email', label: 'Email Notifications', desc: 'Receive notification emails' },
                ].map(channel => (
                  <div key={channel.key} className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-white text-sm font-medium">{channel.label}</p>
                      <p className="text-[#727CFF] text-xs mt-0.5">{channel.desc}</p>
                    </div>
                    <Switch
                      checked={preferences?.[channel.key] !== false}
                      onCheckedChange={(val) => updatePrefMutation.mutate({ [channel.key]: val })}
                    />
                  </div>
                ))}
              </Card>
            </div>

            {/* Categories */}
            <div>
              <h3 className="text-white font-semibold mb-3">Notification Categories</h3>
              <Card className="d216-glass rounded-xl divide-y divide-white/5">
                {[
                  { key: 'events', label: 'Events', desc: 'New events and event updates' },
                  { key: 'rsvps', label: 'RSVPs', desc: 'RSVP confirmations and reminders' },
                  { key: 'membership', label: 'Membership', desc: 'Membership updates and renewals' },
                  { key: 'community', label: 'Community', desc: 'Community messages and updates' },
                  { key: 'volunteer', label: 'Volunteer', desc: 'Volunteer opportunities and shifts' },
                  { key: 'system', label: 'System', desc: 'System updates and announcements' },
                ].map(cat => (
                  <div key={cat.key} className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-white text-sm font-medium">{cat.label}</p>
                      <p className="text-[#727CFF] text-xs mt-0.5">{cat.desc}</p>
                    </div>
                    <Switch
                      checked={preferences?.[cat.key] !== false}
                      onCheckedChange={(val) => updatePrefMutation.mutate({ [cat.key]: val })}
                    />
                  </div>
                ))}
              </Card>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

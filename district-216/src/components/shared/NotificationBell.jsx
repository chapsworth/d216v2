
import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bell, X, Check, Calendar, Users, MessageCircle, Star } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function NotificationBell({ user }) {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: notifications, isLoading } = useQuery({
    queryKey: ['notifications', user?.email],
    queryFn: async () => {
      const { data, error } = await supabase.from('notifications').select('*').eq('user_email', user.email).order('created_date', { ascending: false }).limit(20);
      if (error) throw error;
      return data;
    },
    initialData: [],
    enabled: !!user,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const markAsReadMutation = useMutation({
    mutationFn: async (id) => {
      const { data, error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllAsReadMutation = useMutation({
    mutationFn: async () => {
      const unread = notifications.filter(n => !n.is_read);
      await Promise.all(unread.map(async (n) => {
        const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', n.id).select().single();
        if (error) throw error;
      }));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const deleteNotificationMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('notifications').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const getIcon = (type) => {
    switch (type) {
      case 'event': return Calendar;
      case 'rsvp': return Calendar;
      case 'membership': return Star;
      case 'community': return Users;
      case 'system': return Bell;
      default: return Bell;
    }
  };

  const handleNotificationClick = (notification) => {
    markAsReadMutation.mutate(notification.id);
    if (notification.action_url) {
      navigate(notification.action_url);
      setIsOpen(false);
    }
  };

  if (!user) return null;

  return (
    <div className="relative">
      {/* Bell Button */}
      <Button
        size="icon"
        variant="ghost"
        onClick={() => setIsOpen(!isOpen)}
        className="text-white hover:text-white hover:bg-[#3210FC] hover:scale-110 transition-all duration-200 relative"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <Badge className="absolute -top-1 -right-1 bg-red-500 text-white h-5 w-5 flex items-center justify-center p-0 text-xs">
            {unreadCount > 9 ? '9+' : unreadCount}
          </Badge>
        )}
      </Button>

      {/* Notification Dropdown */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <div 
              className="fixed inset-0 z-40" 
              onClick={() => setIsOpen(false)}
            />

            {/* Dropdown - Centered */}
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              className="fixed top-20 left-0 right-0 mx-auto w-[90%] max-w-md bg-[#0f0a2e] border border-white/[0.08] rounded-lg shadow-xl z-50 max-h-[80vh] overflow-hidden flex flex-col"
            >
              {/* Header */}
              <div className="p-4 border-b border-white/[0.08] flex items-center justify-between">
                <h3 className="text-white font-bold">Notifications</h3>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => markAllAsReadMutation.mutate()}
                      className="text-[#727CFF] hover:text-white text-xs h-7"
                    >
                      <Check className="w-3 h-3 mr-1" />
                      Mark all read
                    </Button>
                  )}
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setIsOpen(false)}
                    className="text-[#727CFF] hover:text-white h-7 w-7"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {/* Notification List */}
              <div className="overflow-y-auto flex-1">
                {isLoading ? (
                  <div className="p-8 text-center text-[#727CFF]">Loading...</div>
                ) : notifications.length === 0 ? (
                  <div className="p-8 text-center">
                    <Bell className="w-12 h-12 text-[#727CFF] mx-auto mb-3 opacity-50" />
                    <p className="text-[#727CFF]">No notifications yet</p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#3210FC]/30">
                    {notifications.map((notification) => {
                      const Icon = getIcon(notification.type);
                      return (
                        <motion.div
                          key={notification.id}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className={`p-4 cursor-pointer transition-colors relative ${
                            !notification.is_read 
                              ? 'bg-white/[0.04] hover:bg-white/[0.05]' 
                              : 'hover:bg-[#3210FC]/5'
                          }`}
                          onClick={() => handleNotificationClick(notification)}
                        >
                          <div className="flex gap-3">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                              !notification.is_read ? 'bg-[#3210FC]' : 'bg-[#3210FC]/30'
                            }`}>
                              <Icon className="w-5 h-5 text-white" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2 mb-1">
                                <h4 className={`text-sm font-medium ${
                                  !notification.is_read ? 'text-white' : 'text-white/80'
                                }`}>
                                  {notification.title}
                                </h4>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteNotificationMutation.mutate(notification.id);
                                  }}
                                  className="text-[#727CFF] hover:text-white h-6 w-6 flex-shrink-0"
                                >
                                  <X className="w-3 h-3" />
                                </Button>
                              </div>
                              <p className="text-sm text-[#727CFF] mb-2">
                                {notification.message}
                              </p>
                              <p className="text-xs text-[#727CFF]/70">
                                {format(new Date(notification.created_date), "MMM d 'at' h:mm a")}
                              </p>
                            </div>
                          </div>
                          {!notification.is_read && (
                            <div className="absolute left-2 top-1/2 -translate-y-1/2 w-2 h-2 bg-[#3210FC] rounded-full" />
                          )}
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

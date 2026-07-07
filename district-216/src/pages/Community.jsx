import React, { useState, useEffect, useRef } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MessageCircle, Send, Users, Hash, Shield, Trash2, Search } from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { toast } from "sonner";

export default function Community() {
  const [selectedChannel, setSelectedChannel] = useState("general");
  const [newMessage, setNewMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [messageLimit, setMessageLimit] = useState(50);
  const navigate = useNavigate();
  
  const queryClient = useQueryClient();

  const { user, navigateToLogin } = useAuth();

  const { data: messages, isLoading } = useQuery({
    queryKey: ['messages', selectedChannel, messageLimit],
    queryFn: async () => {
      const { data } = await supabase.from('chat_messages').select('*').eq('channel', selectedChannel).order('created_date', { ascending: false }).limit(messageLimit);
      return data || [];
    },
    initialData: [],
    enabled: !!user,
  });

  // Subscribe to realtime chat messages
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
        queryClient.invalidateQueries({ queryKey: ['messages', selectedChannel] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [selectedChannel, user, queryClient]);

  const sendMessageMutation = useMutation({
    mutationFn: async (messageData) => {
      const { data, error } = await supabase.from('chat_messages').insert(messageData).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages', selectedChannel] });
      setNewMessage("");
    },
  });

  const deleteMessageMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('chat_messages').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages', selectedChannel] });
      toast.success('Message deleted');
    },
  });

  const handleSendMessage = () => {
    if (!newMessage.trim() || !user) return;
    
    sendMessageMutation.mutate({
      message: newMessage,
      user_email: user.email,
      user_name: user.full_name,
      channel: selectedChannel
    });
  };

  const isAdmin = user?.role === 'admin';

  const filteredMessages = searchQuery
    ? messages.filter(m =>
        m.message?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.user_name?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : messages;

  const channels = [
    { id: "general", name: "General", icon: Hash },
    { id: "events", name: "Events", icon: Hash },
    { id: "research", name: "Research", icon: Hash },
    { id: "integration", name: "Integration", icon: Hash },
    { id: "local_meetups", name: "Meetups", icon: Hash },
  ];

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="d216-glass rounded-2xl p-10 text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-white/[0.06] flex items-center justify-center mx-auto mb-6">
            <Shield className="w-8 h-8 text-[#727CFF]" />
          </div>
          <h1 className="d216-heading text-2xl font-bold text-white mb-3">Members Only</h1>
          <p className="text-white/50 mb-8 leading-relaxed">
            Join the private District216 community to participate in members-only discussions, forums, and Q&As.
          </p>
          <div className="space-y-3">
            <button
              onClick={() => navigateToLogin()}
              className="w-full d216-btn-primary text-white py-3.5 rounded-xl font-medium"
            >
              Sign In
            </button>
            <button
              onClick={() => navigate(createPageUrl("Memberships"))}
              className="w-full border border-white/[0.08] text-white/60 hover:text-white hover:bg-white/[0.04] py-3.5 rounded-xl font-medium transition-all"
            >
              Become a Member
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-10rem)]">
      {/* Header */}
      <div className="px-4 md:px-6 lg:px-8 pt-8 pb-4 flex-shrink-0 max-w-5xl mx-auto w-full">
        <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">Connect</p>
        <h1 className="d216-heading text-3xl font-bold text-white mb-1 flex items-center gap-3">
          <MessageCircle className="w-8 h-8 text-[#3210FC]" />
          Community Chat
        </h1>
        <p className="text-white/40 text-[15px]">
          Connect with fellow members
        </p>
      </div>

      {/* Channel Selector */}
      <div className="px-4 mb-4 flex-shrink-0 overflow-x-auto max-w-5xl mx-auto">
        <Tabs value={selectedChannel} onValueChange={setSelectedChannel}>
          <TabsList className="bg-white/[0.04] border border-white/[0.06] w-full justify-start rounded-xl p-1">
            {channels.map(channel => (
              <TabsTrigger 
                key={channel.id} 
                value={channel.id} 
                className="text-xs flex items-center gap-1 rounded-lg data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/40"
              >
                <channel.icon className="w-3 h-3" />
                {channel.name}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {/* Search */}
      <div className="px-4 mb-3 flex-shrink-0 max-w-5xl mx-auto w-full">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/25" />
          <Input
            placeholder="Search messages..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-9 pl-9 bg-white/[0.03] border-white/[0.06] text-white text-sm placeholder:text-white/20 rounded-lg"
          />
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 space-y-2.5 mb-4 max-w-5xl mx-auto w-full">
        {/* Load more */}
        {!searchQuery && messages.length >= messageLimit && (
          <button
            onClick={() => setMessageLimit(prev => prev + 50)}
            className="w-full text-center py-2 text-sm text-[#727CFF] hover:text-white transition-colors"
          >
            Load older messages...
          </button>
        )}

        {filteredMessages.map((message, index) => (
          <motion.div
            key={message.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.02 }}
          >
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] p-3 hover:bg-white/[0.04] transition-colors">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#3210FC] to-[#727CFF] flex items-center justify-center flex-shrink-0">
                  <span className="text-white text-xs font-bold">
                    {message.user_name?.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2 mb-1">
                    <span className="font-medium text-white text-sm">{message.user_name}</span>
                    <span className="text-[10px] text-white/25">
                      {format(new Date(message.created_date), "h:mm a")}
                    </span>
                  </div>
                  <p className="text-sm text-white/50 break-words leading-relaxed">{message.message}</p>
                </div>
                
                {isAdmin && (
                  <button
                    onClick={() => {
                      if (confirm('Delete this message?')) {
                        deleteMessageMutation.mutate(message.id);
                      }
                    }}
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-white/20 hover:text-red-400 hover:bg-red-500/10 transition-all flex-shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        ))}

        {filteredMessages.length === 0 && !isLoading && (
          <div className="text-center py-20">
            <div className="w-16 h-16 rounded-2xl bg-white/[0.04] flex items-center justify-center mx-auto mb-5">
              <MessageCircle className="w-8 h-8 text-[#727CFF]" />
            </div>
            <p className="text-white/60 text-lg font-medium mb-1">{searchQuery ? 'No messages found' : 'No messages yet'}</p>
            <p className="text-white/30 text-sm">{searchQuery ? 'Try a different search term' : 'Start the conversation!'}</p>
          </div>
        )}
      </div>

      {/* Message Input */}
      <div className="px-4 pb-4 flex-shrink-0 max-w-5xl mx-auto w-full">
        <div className="flex gap-2">
          <Input
            placeholder="Type your message..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
            className="h-12 bg-white/[0.04] border-white/[0.06] text-white placeholder:text-white/25 rounded-xl"
          />
          <button
            onClick={handleSendMessage}
            disabled={!newMessage.trim() || sendMessageMutation.isPending}
            className="d216-btn-primary rounded-xl w-12 h-12 flex items-center justify-center disabled:opacity-40"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
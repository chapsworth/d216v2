import React, { useState, useEffect, useRef } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { hasRole } from "@/lib/roles";
import { Send, Hash, Users, ArrowLeft } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { format, isToday, isYesterday } from "date-fns";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";

const CHANNELS = [
  { id: "general", label: "General", icon: Hash, description: "Team-wide announcements" },
  { id: "events", label: "Events", icon: Hash, description: "Event coordination" },
  { id: "volunteers", label: "Volunteers", icon: Users, description: "Volunteer coordination" },
];

const formatMessageTime = (ts) => {
  const d = new Date(ts);
  if (isToday(d)) return format(d, "h:mm a");
  if (isYesterday(d)) return `Yesterday ${format(d, "h:mm a")}`;
  return format(d, "MMM d, h:mm a");
};

const groupByDate = (messages) => {
  const groups = [];
  let currentDate = null;
  for (const msg of messages) {
    const d = new Date(msg.created_at);
    const label = isToday(d) ? "Today" : isYesterday(d) ? "Yesterday" : format(d, "MMMM d, yyyy");
    if (label !== currentDate) {
      groups.push({ type: "date", label });
      currentDate = label;
    }
    groups.push({ type: "message", data: msg });
  }
  return groups;
};

export default function StaffMessages() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeChannel, setActiveChannel] = useState("general");
  const [draft, setDraft] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  const { data: messages = [], isError } = useQuery({
    queryKey: ["staff-messages", activeChannel],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("staff_messages")
        .select("*")
        .eq("channel", activeChannel)
        .order("created_at", { ascending: true })
        .limit(200);
      if (error) throw error;
      return data || [];
    },
    enabled: !!user,
    refetchInterval: false,
  });

  // Real-time subscription
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`staff-messages-${activeChannel}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "staff_messages", filter: `channel=eq.${activeChannel}` },
        (payload) => {
          queryClient.setQueryData(["staff-messages", activeChannel], (old = []) => [...old, payload.new]);
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user, activeChannel, queryClient]);

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMutation = useMutation({
    mutationFn: async (content) => {
      const { error } = await supabase.from("staff_messages").insert({
        channel: activeChannel,
        sender_id: user.id,
        sender_name: user.full_name || user.email?.split("@")[0] || "Staff",
        content,
      });
      if (error) throw error;
    },
    onError: (e) => toast.error(`Failed to send: ${e.message}`),
  });

  const handleSend = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    sendMutation.mutate(text);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const grouped = groupByDate(messages);
  const activeChannelInfo = CHANNELS.find(c => c.id === activeChannel);

  return (
    <div className="min-h-screen pt-20 flex flex-col">
      <div className="max-w-6xl mx-auto w-full flex-1 flex flex-col px-4 md:px-6 pb-4">

        {/* Header */}
        <div className="mb-4 flex items-center gap-3">
          <Button variant="ghost" onClick={() => navigate(createPageUrl("StaffDashboard"))} className="text-[#727CFF] hover:text-white">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Dashboard
          </Button>
          <div>
            <p className="text-[#727CFF]/60 text-xs font-medium tracking-[0.15em] uppercase">STAFF PORTAL</p>
            <h1 className="d216-heading text-2xl font-bold text-white">Messages</h1>
          </div>
        </div>

        {/* Main layout */}
        <div className="flex-1 flex gap-4 min-h-0" style={{ height: 'calc(100vh - 220px)' }}>

          {/* Channel sidebar */}
          <div className="w-52 flex-shrink-0 hidden md:flex flex-col gap-1">
            <p className="text-[10px] text-[#727CFF]/50 uppercase tracking-widest font-semibold px-2 mb-1">Channels</p>
            {CHANNELS.map(ch => (
              <button
                key={ch.id}
                onClick={() => setActiveChannel(ch.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-left transition-all ${
                  activeChannel === ch.id
                    ? 'bg-[#3210FC]/20 text-white border border-[#3210FC]/30'
                    : 'text-white/50 hover:text-white/80 hover:bg-white/[0.05]'
                }`}
              >
                <ch.icon className={`w-4 h-4 flex-shrink-0 ${activeChannel === ch.id ? 'text-[#727CFF]' : 'text-white/30'}`} />
                <span className="truncate"># {ch.label}</span>
              </button>
            ))}
          </div>

          {/* Chat panel */}
          <div className="flex-1 flex flex-col bg-white/[0.02] border border-white/[0.06] rounded-2xl overflow-hidden">

            {/* Channel header */}
            <div className="flex items-center gap-3 px-4 py-3 border-b border-white/[0.06] flex-shrink-0">
              <Hash className="w-4 h-4 text-[#727CFF]" />
              <div>
                <p className="text-white font-semibold text-sm">{activeChannelInfo?.label}</p>
                <p className="text-white/40 text-xs">{activeChannelInfo?.description}</p>
              </div>
              {/* Mobile channel picker */}
              <div className="ml-auto flex gap-1 md:hidden">
                {CHANNELS.map(ch => (
                  <button key={ch.id} onClick={() => setActiveChannel(ch.id)}
                    className={`text-xs px-2.5 py-1 rounded-lg transition-all ${activeChannel === ch.id ? 'bg-[#3210FC]/30 text-white' : 'text-white/40 hover:text-white/70'}`}>
                    #{ch.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Messages area */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1 min-h-0">
              {isError ? (
                <div className="text-center py-12">
                  <p className="text-red-400/80 text-sm mb-2">Could not load messages</p>
                  <p className="text-white/30 text-xs">Run the migration at supabase/migrations/20260617000000_staff_messages.sql in your Supabase dashboard</p>
                </div>
              ) : messages.length === 0 ? (
                <div className="text-center py-12">
                  <div className="w-12 h-12 rounded-2xl bg-[#3210FC]/10 flex items-center justify-center mx-auto mb-3">
                    <Hash className="w-6 h-6 text-[#727CFF]/60" />
                  </div>
                  <p className="text-white/50 text-sm">No messages yet in #{activeChannelInfo?.label}</p>
                  <p className="text-white/30 text-xs mt-1">Be the first to say something!</p>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {grouped.map((item, i) => {
                    if (item.type === "date") {
                      return (
                        <div key={`date-${i}`} className="flex items-center gap-3 py-2">
                          <div className="flex-1 h-px bg-white/[0.06]" />
                          <span className="text-white/30 text-xs">{item.label}</span>
                          <div className="flex-1 h-px bg-white/[0.06]" />
                        </div>
                      );
                    }
                    const msg = item.data;
                    const isOwn = msg.sender_id === user?.id;
                    const initials = (msg.sender_name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`flex gap-2.5 group ${isOwn ? 'flex-row-reverse' : ''}`}
                      >
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#3210FC]/50 to-[#727CFF]/50 flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0 mt-0.5">
                          {initials}
                        </div>
                        <div className={`max-w-[75%] ${isOwn ? 'items-end' : 'items-start'} flex flex-col gap-0.5`}>
                          {!isOwn && <p className="text-[#727CFF]/80 text-[11px] font-medium px-1">{msg.sender_name}</p>}
                          <div className={`px-3 py-2 rounded-2xl text-sm leading-relaxed ${
                            isOwn
                              ? 'bg-[#3210FC]/30 text-white rounded-tr-sm'
                              : 'bg-white/[0.06] text-white/90 rounded-tl-sm'
                          }`}>
                            {msg.content}
                          </div>
                          <p className="text-white/25 text-[10px] px-1">{formatMessageTime(msg.created_at)}</p>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Input */}
            <div className="px-4 py-3 border-t border-white/[0.06] flex-shrink-0">
              <div className="flex gap-2">
                <Input
                  ref={inputRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={`Message #${activeChannelInfo?.label}...`}
                  className="flex-1 bg-white/[0.05] border-white/[0.08] text-white placeholder:text-white/30 rounded-xl"
                />
                <Button
                  onClick={handleSend}
                  disabled={!draft.trim() || sendMutation.isPending}
                  className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white px-3 rounded-xl"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
              <p className="text-white/20 text-xs mt-1.5 pl-1">Press Enter to send · Shift+Enter for new line</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

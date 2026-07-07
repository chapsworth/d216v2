import React, { useState, useMemo, useEffect } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useSearchParams, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ArrowLeft, Calendar, CheckCircle, Clock, CreditCard,
  Gift, Loader2, Mail, MapPin, Phone, ShoppingCart,
  Star, Ticket, User, UserPlus, Users, Shield, Bell, Send,
  ExternalLink, Globe, MessageCircle, Save, FileText, Activity,
  TrendingUp, Award, AlertCircle, Copy, Download
} from "lucide-react";
import { format, formatDistanceToNow, subDays, eachDayOfInterval, startOfDay } from "date-fns";
import { motion } from "framer-motion";
import { hasRole, getRoleLabel, getRoleBadgeColor } from "@/lib/roles";
import { GUEST_LIMITS, COMP_LIMITS } from "@/lib/membership";
import { toast } from "sonner";

function downloadCsv(filename, rows) {
  if (!rows || rows.length === 0) return;
  const headers = Array.from(
    rows.reduce((set, r) => { Object.keys(r).forEach((k) => set.add(k)); return set; }, new Set())
  );
  const escape = (v) => {
    if (v == null) return "";
    const s = typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.join(","), ...rows.map((r) => headers.map((h) => escape(r[h])).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const TIER_COLORS = {
  online: "bg-green-500",
  tdh: "bg-blue-500",
  marquee: "bg-purple-500",
  business: "bg-orange-500",
};

const TIER_LABELS = {
  online: "Online",
  tdh: "The District House",
  marquee: "Marquee",
  business: "Business",
};

export default function MemberProfile() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const memberId = searchParams.get("id");
  const [activeTab, setActiveTab] = useState("activity");
  const [notesDraft, setNotesDraft] = useState("");
  const [notesEditing, setNotesEditing] = useState(false);

  const isAdmin = hasRole(user, "admin");
  const isManagerUp = hasRole(user, "manager");

  // Direct-message composer state (admin/manager only).
  const [dmSubject, setDmSubject] = useState("");
  const [dmBody, setDmBody] = useState("");

  // ── Core member data ──
  const { data: member, isLoading } = useQuery({
    queryKey: ["member-profile", memberId],
    queryFn: async () => {
      const { data, error } = await supabase.from("members").select("*").eq("id", memberId).single();
      if (error) throw error;
      return data;
    },
    enabled: !!memberId && !!user,
  });

  const email = member?.created_by || member?.email;

  // Sync notes draft when member loads.
  useEffect(() => {
    if (member && !notesEditing) setNotesDraft(member.notes || "");
  }, [member?.id, member?.notes, notesEditing]);

  // ── All activity queries (parallel, keyed to email) ──
  const { data: checkIns = [] } = useQuery({
    queryKey: ["member-checkins", email],
    queryFn: async () => {
      const { data } = await supabase
        .from("event_check_ins")
        .select("*")
        .eq("user_email", email)
        .order("check_in_time", { ascending: false })
        .limit(100);
      return data || [];
    },
    enabled: !!email,
  });

  const { data: rsvps = [] } = useQuery({
    queryKey: ["member-rsvps", email],
    queryFn: async () => {
      const { data } = await supabase
        .from("rsvps")
        .select("*")
        .eq("user_email", email)
        .order("created_date", { ascending: false })
        .limit(100);
      return data || [];
    },
    enabled: !!email,
  });

  const { data: orders = [] } = useQuery({
    queryKey: ["member-orders", email],
    queryFn: async () => {
      const { data } = await supabase
        .from("orders")
        .select("*")
        .eq("user_email", email)
        .order("created_date", { ascending: false })
        .limit(50);
      return data || [];
    },
    enabled: !!email,
  });

  const { data: guestEntries = [] } = useQuery({
    queryKey: ["member-guests", email],
    queryFn: async () => {
      const { data } = await supabase
        .from("guest_entries")
        .select("*")
        .eq("member_email", email)
        .order("check_in_time", { ascending: false })
        .limit(100);
      return data || [];
    },
    enabled: !!email,
  });

  const { data: comps = [] } = useQuery({
    queryKey: ["member-comps", email],
    queryFn: async () => {
      const { data } = await supabase
        .from("comps")
        .select("*")
        .eq("email", email)
        .order("created_date", { ascending: false })
        .limit(50);
      return data || [];
    },
    enabled: !!email,
  });

  const { data: subscriptions = [] } = useQuery({
    queryKey: ["member-subscriptions", email],
    queryFn: async () => {
      const { data } = await supabase
        .from("subscriptions")
        .select("*")
        .eq("user_email", email)
        .order("created_date", { ascending: false })
        .limit(20);
      return data || [];
    },
    enabled: !!email,
  });

  const { data: volunteerHistory = [] } = useQuery({
    queryKey: ["member-volunteer", email],
    queryFn: async () => {
      const { data } = await supabase
        .from("volunteers")
        .select("*")
        .eq("email", email)
        .order("created_date", { ascending: false })
        .limit(50);
      return data || [];
    },
    enabled: !!email,
  });

  // ── Admin-only data ──
  const { data: addresses = [] } = useQuery({
    queryKey: ["member-addresses", email],
    queryFn: async () => {
      const { data } = await supabase
        .from("addresses")
        .select("*")
        .eq("user_email", email)
        .order("is_default", { ascending: false });
      return data || [];
    },
    enabled: !!email && isManagerUp,
  });

  const { data: notifications = [] } = useQuery({
    queryKey: ["member-notifications", email],
    queryFn: async () => {
      const { data } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_email", email)
        .order("created_date", { ascending: false })
        .limit(50);
      return data || [];
    },
    enabled: !!email && isManagerUp,
  });

  // Circle.so posts authored by this member.
  const { data: circlePosts = [] } = useQuery({
    queryKey: ["member-circle-posts", email],
    queryFn: async () => {
      const { data } = await supabase
        .from("circle_posts")
        .select("*")
        .eq("author_email", email)
        .order("published_at", { ascending: false })
        .limit(100);
      return data || [];
    },
    enabled: !!email,
  });

  // Engagement metrics from the analytics view (lifetime / 30d / 90d / 365d).
  const { data: engagement } = useQuery({
    queryKey: ["member-engagement-row", memberId],
    queryFn: async () => {
      const { data } = await supabase
        .from("member_engagement")
        .select("*")
        .eq("member_id", memberId)
        .single();
      return data;
    },
    enabled: !!memberId && isManagerUp,
  });

  // Linked auth user row (for users.role / last_sign_in_at if available).
  const { data: authUser } = useQuery({
    queryKey: ["member-auth-user", email],
    queryFn: async () => {
      const { data } = await supabase
        .from("users")
        .select("id, email, full_name, role, created_at, last_sign_in_at")
        .ilike("email", email)
        .maybeSingle();
      return data;
    },
    enabled: !!email && isManagerUp,
  });

  // ── Admin mutations ──
  const updateRoleMutation = useMutation({
    mutationFn: async (role) => {
      const { error } = await supabase.rpc("admin_set_user_role", { p_email: email, p_role: role });
      if (error) throw error;
      return role;
    },
    onSuccess: (role) => {
      queryClient.invalidateQueries({ queryKey: ["member-profile", memberId] });
      queryClient.invalidateQueries({ queryKey: ["member-auth-user", email] });
      queryClient.invalidateQueries({ queryKey: ["staff-members"] });
      toast.success(`Role set to ${role}`);
    },
    onError: (e) => toast.error(`Role update failed: ${e.message}`),
  });

  const updateTierMutation = useMutation({
    mutationFn: async (tier) => {
      const { error } = await supabase.from("members").update({ membership_tier: tier }).eq("id", memberId);
      if (error) throw error;
      return tier;
    },
    onSuccess: (tier) => {
      queryClient.invalidateQueries({ queryKey: ["member-profile", memberId] });
      queryClient.invalidateQueries({ queryKey: ["staff-members"] });
      toast.success(`Tier set to ${tier}`);
    },
    onError: (e) => toast.error(`Tier update failed: ${e.message}`),
  });

  const updateNotesMutation = useMutation({
    mutationFn: async (notes) => {
      const { error } = await supabase.from("members").update({ notes }).eq("id", memberId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["member-profile", memberId] });
      setNotesEditing(false);
      toast.success("Notes saved");
    },
    onError: (e) => toast.error(`Failed to save notes: ${e.message}`),
  });

  const sendDirectMessageMutation = useMutation({
    mutationFn: async ({ subject, message }) => {
      // Push to notifications + send email.
      const { error: nErr } = await supabase.from("notifications").insert({
        user_email: email,
        title: subject,
        message,
        type: "message",
        channel: "email",
      });
      if (nErr) throw nErr;
      const { error: eErr } = await supabase.functions.invoke("send-email", {
        body: {
          type: "direct_message",
          data: {
            recipient_email: email,
            user_name: member?.full_name || member?.name || email,
            subject,
            message,
            from_name: user?.full_name || "District 216",
          },
        },
      });
      if (eErr) throw eErr;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["member-notifications", email] });
      toast.success("Message sent");
    },
    onError: (e) => toast.error(`Send failed: ${e.message}`),
  });

  // ── Lookup event titles for IDs we have ──
  const allEventIds = [...new Set([
    ...checkIns.map(c => c.event_id),
    ...rsvps.map(r => r.event_id),
    ...guestEntries.map(g => g.event_id),
    ...comps.map(c => c.event_id),
    ...volunteerHistory.map(v => v.event_id),
  ].filter(Boolean))];

  const { data: events = [] } = useQuery({
    queryKey: ["member-events", allEventIds.sort().join(",")],
    queryFn: async () => {
      if (!allEventIds.length) return [];
      const { data } = await supabase
        .from("events")
        .select("id, title, date, location")
        .in("id", allEventIds);
      return data || [];
    },
    enabled: allEventIds.length > 0,
  });

  const eventMap = Object.fromEntries(events.map(e => [e.id, e]));
  const getEventName = (id) => eventMap[id]?.title || id?.substring(0, 8) || "Unknown";
  const getEventDate = (id) => eventMap[id]?.date;

  // ── Build unified activity timeline ──
  const timeline = [
    ...checkIns.map(c => ({
      type: "checkin", date: c.check_in_time, icon: CheckCircle, color: "text-green-400",
      title: "Checked in", detail: getEventName(c.event_id),
      meta: c.check_in_method ? `via ${c.check_in_method}` : null,
    })),
    ...rsvps.map(r => ({
      type: "rsvp", date: r.rsvp_date || r.created_date, icon: Calendar, color: "text-blue-400",
      title: `RSVP'd ${r.status || "going"}`, detail: getEventName(r.event_id),
      meta: r.guest_count ? `+${r.guest_count} guests` : null,
    })),
    ...orders.map(o => ({
      type: "order", date: o.created_date, icon: ShoppingCart, color: "text-amber-400",
      title: `Order #${o.order_number || "—"}`, detail: `$${(o.total || 0).toFixed(2)}`,
      meta: o.status,
    })),
    ...guestEntries.map(g => ({
      type: "guest", date: g.check_in_time || g.created_date, icon: UserPlus, color: "text-purple-400",
      title: "Guest check-in", detail: g.guest_name,
      meta: getEventName(g.event_id),
    })),
    ...comps.map(c => ({
      type: "comp", date: c.check_in_time || c.created_date, icon: Ticket, color: "text-pink-400",
      title: `Comp (${c.role || "VIP"})`, detail: getEventName(c.event_id),
      meta: c.status,
    })),
    ...subscriptions.map(s => ({
      type: "subscription", date: s.start_date || s.created_date, icon: CreditCard, color: "text-cyan-400",
      title: `Subscription: ${s.membership_tier}`, detail: `$${(s.amount || 0).toFixed(2)}/${s.billing_cycle || "month"}`,
      meta: s.status,
    })),
    ...volunteerHistory.map(v => ({
      type: "volunteer", date: v.created_date, icon: Star, color: "text-yellow-400",
      title: "Volunteered", detail: v.role || "General",
      meta: getEventName(v.event_id),
    })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  // ── Stats ──
  const totalEventsAttended = checkIns.length;
  const totalRSVPs = rsvps.length;
  const totalSpent = orders.reduce((s, o) => s + (o.total || 0), 0);
  const totalGuestsBrought = guestEntries.length;
  const guestLimit = GUEST_LIMITS[member?.membership_tier] || 0;
  const guestsUsed = member?.guests_used_this_year || 0;
  const compLimit = COMP_LIMITS[member?.membership_tier] || 0;
  const compsUsed = member?.comps_used_this_year || 0;

  // 60-day check-in heatmap.
  const heatmap = useMemo(() => {
    const now = new Date();
    const days = eachDayOfInterval({ start: subDays(now, 59), end: now });
    const counts = {};
    checkIns.forEach((c) => {
      if (!c.check_in_time) return;
      const k = format(startOfDay(new Date(c.check_in_time)), "yyyy-MM-dd");
      counts[k] = (counts[k] || 0) + 1;
    });
    const max = Math.max(1, ...Object.values(counts));
    return days.map((d) => ({
      date: d,
      key: format(d, "yyyy-MM-dd"),
      count: counts[format(d, "yyyy-MM-dd")] || 0,
      intensity: (counts[format(d, "yyyy-MM-dd")] || 0) / max,
    }));
  }, [checkIns]);

  // RSVP-vs-attended (no-show rate).
  const noShowCount = rsvps.filter((r) => {
    if (r.status !== "going") return false;
    const ev = eventMap[r.event_id];
    if (!ev?.date) return false;
    if (new Date(ev.date) > new Date()) return false;
    return !checkIns.some((c) => c.event_id === r.event_id);
  }).length;
  const attendedRSVPs = rsvps.filter((r) =>
    r.status === "going" && checkIns.some((c) => c.event_id === r.event_id)
  ).length;
  const showRate = (attendedRSVPs + noShowCount) > 0
    ? Math.round((attendedRSVPs / (attendedRSVPs + noShowCount)) * 100)
    : null;

  if (!memberId) {
    return (
      <div className="min-h-screen pt-20 p-6 flex items-center justify-center">
        <p className="text-white/60">No member selected</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#727CFF] animate-spin" />
      </div>
    );
  }

  if (!member) {
    return (
      <div className="min-h-screen pt-20 p-6 flex items-center justify-center">
        <p className="text-white/60">Member not found</p>
      </div>
    );
  }

  const initials = (member.full_name || member.name || "?")
    .split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase();
  const activeSub = subscriptions.find(s => s.status === "active");

  return (
    <div className="min-h-screen pt-20 p-4 md:p-6">
      <div className="max-w-5xl mx-auto">
        {/* Back */}
        <Button
          variant="ghost"
          onClick={() => navigate(-1)}
          className="text-[#727CFF] hover:text-white mb-4 -ml-2"
        >
          <ArrowLeft className="w-4 h-4 mr-2" /> Back
        </Button>
        {isManagerUp && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadCsv(
              `d216-${(member?.full_name || email || "member").replace(/[^a-z0-9]+/gi, "_")}-history.csv`,
              timeline.map((t) => ({
                date: t.date,
                type: t.type,
                title: t.title,
                detail: t.detail,
                meta: t.meta || "",
              }))
            )}
            className="float-right border-white/[0.08] text-white/70 hover:text-white"
          >
            <Download className="w-3 h-3 mr-1" /> Export
          </Button>
        )}

        {/* Profile Header Card */}
        <Card className="bg-gradient-to-br from-white/[0.06] to-transparent border-white/[0.08] p-6 mb-6">
          <div className="flex flex-col sm:flex-row items-start gap-5">
            {/* Avatar */}
            <div className={`w-20 h-20 rounded-2xl ${TIER_COLORS[member.membership_tier] || "bg-gray-600"} flex items-center justify-center text-white font-bold text-2xl shrink-0`}>
              {member.avatar_url || member.profile_photo_url ? (
                <img src={member.avatar_url || member.profile_photo_url} alt="" className="w-full h-full rounded-2xl object-cover" />
              ) : initials}
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 flex-wrap mb-1">
                <h1 className="d216-heading text-2xl font-bold text-white">
                  {member.full_name || member.name || email}
                </h1>
                <Badge className={`${TIER_COLORS[member.membership_tier]} text-white text-xs`}>
                  {TIER_LABELS[member.membership_tier] || "Unknown"}
                </Badge>
                {member.role && member.role !== "member" && (
                  <Badge className={`bg-gradient-to-r ${getRoleBadgeColor(member.role)} text-white text-xs`}>
                    <Shield className="w-3 h-3 mr-1" />
                    {getRoleLabel(member.role)}
                  </Badge>
                )}
                {member.circle_so_id && (
                  <Badge
                    className="bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-xs"
                    title={member.last_sync_date ? `Last sync ${formatDistanceToNow(new Date(member.last_sync_date), { addSuffix: true })}` : "Synced from Circle.so"}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 mr-1.5" />
                    Circle.so
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/50">
                {email && (
                  <span className="flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-[#727CFF]" /> {email}
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(email);
                        toast.success("Email copied");
                      }}
                      className="text-white/40 hover:text-white p-0.5 rounded"
                      title="Copy email"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  </span>
                )}
                {member.phone && (
                  <span className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-[#727CFF]" /> {member.phone}
                  </span>
                )}
                {member.joined_date && (
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#727CFF]" /> Joined {format(new Date(member.joined_date), "MMM yyyy")}
                  </span>
                )}
              </div>

              {member.bio && (
                <p className="text-white/40 text-sm mt-2 line-clamp-2">{member.bio}</p>
              )}

              {member.interests?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {member.interests.map((tag, i) => (
                    <span key={i} className="px-2 py-0.5 rounded-full bg-[#3210FC]/20 text-[#727CFF] text-xs">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
          {[
            { label: "Events Attended", value: totalEventsAttended, icon: CheckCircle, color: "text-green-400" },
            { label: "RSVPs", value: totalRSVPs, icon: Calendar, color: "text-blue-400" },
            { label: "Total Spent", value: `$${totalSpent.toFixed(0)}`, icon: ShoppingCart, color: "text-amber-400" },
            { label: "Guests Brought", value: totalGuestsBrought, icon: UserPlus, color: "text-purple-400" },
            { label: "Guest Passes", value: `${guestsUsed}/${guestLimit}`, icon: Gift, color: "text-pink-400" },
          ].map((stat, i) => (
            <Card key={i} className="bg-white/[0.04] border-white/[0.08] p-3 text-center">
              <stat.icon className={`w-5 h-5 ${stat.color} mx-auto mb-1`} />
              <div className="text-white font-bold text-lg">{stat.value}</div>
              <div className="text-white/40 text-xs">{stat.label}</div>
            </Card>
          ))}
        </div>

        {/* Subscription Card */}
        {activeSub && (
          <Card className="bg-gradient-to-r from-[#3210FC]/20 to-purple-500/10 border-[#3210FC]/30 p-4 mb-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CreditCard className="w-5 h-5 text-[#727CFF]" />
                <div>
                  <p className="text-white font-semibold text-sm">
                    Active Subscription: {TIER_LABELS[activeSub.membership_tier] || activeSub.membership_tier}
                  </p>
                  <p className="text-white/40 text-xs">
                    ${(activeSub.amount || 0).toFixed(2)}/{activeSub.billing_cycle || "month"}
                    {activeSub.start_date && ` · Since ${format(new Date(activeSub.start_date), "MMM d, yyyy")}`}
                    {activeSub.end_date && ` · Renews ${format(new Date(activeSub.end_date), "MMM d, yyyy")}`}
                  </p>
                </div>
              </div>
              <Badge className="bg-green-500/20 text-green-400 border-0">Active</Badge>
            </div>
          </Card>
        )}

        {/* Admin Action Panel */}
        {isManagerUp && (
          <Card className="bg-white/[0.04] border-[#727CFF]/20 p-4 mb-6">
            <div className="flex items-center gap-2 mb-3">
              <Shield className="w-4 h-4 text-[#727CFF]" />
              <h3 className="text-white font-semibold text-sm">Admin Tools</h3>
              {isAdmin ? (
                <Badge className="bg-red-500/20 text-red-300 border-0 text-[10px]">Full Access</Badge>
              ) : (
                <Badge className="bg-yellow-500/20 text-yellow-300 border-0 text-[10px]">Manager</Badge>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Membership tier */}
              <div>
                <label className="text-white/40 text-[11px] uppercase tracking-wider">Tier</label>
                <Select
                  value={member.membership_tier || "online"}
                  onValueChange={(v) => updateTierMutation.mutate(v)}
                  disabled={updateTierMutation.isPending}
                >
                  <SelectTrigger className="bg-white/[0.04] border-white/10 text-white h-9 mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="online">Online</SelectItem>
                    <SelectItem value="tdh">The District House</SelectItem>
                    <SelectItem value="marquee">Marquee</SelectItem>
                    <SelectItem value="business">Business</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Role (admin only) */}
              <div>
                <label className="text-white/40 text-[11px] uppercase tracking-wider">Role</label>
                <Select
                  value={authUser?.role || member.role || "member"}
                  onValueChange={(v) => updateRoleMutation.mutate(v)}
                  disabled={!isAdmin || updateRoleMutation.isPending}
                >
                  <SelectTrigger className="bg-white/[0.04] border-white/10 text-white h-9 mt-1 disabled:opacity-50">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="member">Member</SelectItem>
                    <SelectItem value="volunteer">Volunteer</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
                {!isAdmin && (
                  <p className="text-white/30 text-[10px] mt-1">Admin only</p>
                )}
              </div>

              {/* Quick links */}
              <div className="flex flex-col gap-2">
                <label className="text-white/40 text-[11px] uppercase tracking-wider">Quick Actions</label>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 h-9 border-white/10 text-white/80 hover:text-white hover:bg-white/[0.06]"
                    onClick={() => navigate(`${createPageUrl("Comps")}?email=${encodeURIComponent(email)}`)}
                  >
                    <Ticket className="w-3.5 h-3.5 mr-1" /> Comp
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 h-9 border-white/10 text-white/80 hover:text-white hover:bg-white/[0.06]"
                    onClick={() => setActiveTab("messages")}
                  >
                    <Send className="w-3.5 h-3.5 mr-1" /> Message
                  </Button>
                </div>
              </div>
            </div>

            {/* Allowance bars */}
            <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-white/[0.06]">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-white/50">Guest passes used</span>
                  <span className="text-white">{guestsUsed} / {guestLimit}</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full bg-purple-400"
                    style={{ width: `${guestLimit ? Math.min(100, (guestsUsed / guestLimit) * 100) : 0}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-white/50">Comps used</span>
                  <span className="text-white">{compsUsed} / {compLimit}</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full bg-pink-400"
                    style={{ width: `${compLimit ? Math.min(100, (compsUsed / compLimit) * 100) : 0}%` }}
                  />
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* Engagement summary (manager+) */}
        {isManagerUp && engagement && (
          <Card className="bg-white/[0.04] border-white/[0.08] p-4 mb-6">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="w-4 h-4 text-[#727CFF]" />
              <h3 className="text-white font-semibold text-sm">Engagement</h3>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-center">
              <div>
                <div className="text-white text-lg font-bold">{engagement.lifetime_check_ins ?? 0}</div>
                <div className="text-white/40 text-[10px] uppercase tracking-wider">Lifetime</div>
              </div>
              <div>
                <div className="text-white text-lg font-bold">{engagement.check_ins_30d ?? 0}</div>
                <div className="text-white/40 text-[10px] uppercase tracking-wider">Last 30 d</div>
              </div>
              <div>
                <div className="text-white text-lg font-bold">{engagement.check_ins_90d ?? 0}</div>
                <div className="text-white/40 text-[10px] uppercase tracking-wider">Last 90 d</div>
              </div>
              <div>
                <div className="text-white text-lg font-bold">{engagement.check_ins_365d ?? 0}</div>
                <div className="text-white/40 text-[10px] uppercase tracking-wider">Last year</div>
              </div>
              <div>
                <div className="text-white text-lg font-bold">{showRate != null ? `${showRate}%` : "—"}</div>
                <div className="text-white/40 text-[10px] uppercase tracking-wider">Show rate</div>
              </div>
            </div>

            {/* 60-day heatmap */}
            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <div className="text-white/40 text-[11px] uppercase tracking-wider">Last 60 days</div>
                {engagement.first_check_in && (
                  <div className="text-white/40 text-[11px]">
                    First check-in {format(new Date(engagement.first_check_in), "MMM d, yyyy")}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-[repeat(60,minmax(0,1fr))] gap-0.5">
                {heatmap.map((d) => (
                  <div
                    key={d.key}
                    title={`${format(d.date, "MMM d")} — ${d.count} check-in${d.count === 1 ? "" : "s"}`}
                    className="aspect-square rounded-sm"
                    style={{
                      background: d.count
                        ? `rgba(114,124,255,${0.2 + d.intensity * 0.7})`
                        : "rgba(255,255,255,0.04)",
                    }}
                  />
                ))}
              </div>
            </div>
          </Card>
        )}

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="bg-white/[0.04] border border-white/[0.08] mb-4 flex-wrap h-auto">
            <TabsTrigger value="activity" className="data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/50">
              All Activity ({timeline.length})
            </TabsTrigger>
            <TabsTrigger value="events" className="data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/50">
              Events ({checkIns.length})
            </TabsTrigger>
            <TabsTrigger value="orders" className="data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/50">
              Orders ({orders.length})
            </TabsTrigger>
            <TabsTrigger value="subscriptions" className="data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/50">
              Subscriptions ({subscriptions.length})
            </TabsTrigger>
            {member.circle_so_id && (
              <TabsTrigger value="circle" className="data-[state=active]:bg-cyan-500 data-[state=active]:text-white text-white/50">
                Circle ({circlePosts.length})
              </TabsTrigger>
            )}
            {isManagerUp && (
              <>
                <TabsTrigger value="integrations" className="data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/50">
                  Integrations
                </TabsTrigger>
                <TabsTrigger value="messages" className="data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/50">
                  Messages ({notifications.length})
                </TabsTrigger>
                <TabsTrigger value="info" className="data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/50">
                  Info & Notes
                </TabsTrigger>
              </>
            )}
          </TabsList>

          {/* All Activity Timeline */}
          <TabsContent value="activity">
            {timeline.length === 0 ? (
              <Card className="bg-white/[0.04] border-white/[0.08] p-12 text-center">
                <Clock className="w-12 h-12 text-[#727CFF]/30 mx-auto mb-3" />
                <p className="text-white/50">No activity recorded yet</p>
              </Card>
            ) : (
              <div className="space-y-1">
                {timeline.map((item, i) => {
                  const Icon = item.icon;
                  return (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.02 }}
                    >
                      <Card className="bg-white/[0.03] border-white/[0.06] hover:border-white/[0.12] transition-all p-3 flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-lg bg-white/[0.06] flex items-center justify-center shrink-0`}>
                          <Icon className={`w-4 h-4 ${item.color}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-white text-sm font-medium">{item.title}</span>
                            {item.meta && (
                              <span className="text-white/30 text-xs">{item.meta}</span>
                            )}
                          </div>
                          <p className="text-white/50 text-xs truncate">{item.detail}</p>
                        </div>
                        <div className="text-white/30 text-xs shrink-0 text-right">
                          {item.date ? (
                            <>
                              <div>{format(new Date(item.date), "MMM d, yyyy")}</div>
                              <div>{formatDistanceToNow(new Date(item.date), { addSuffix: true })}</div>
                            </>
                          ) : "—"}
                        </div>
                      </Card>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Events Tab */}
          <TabsContent value="events">
            {checkIns.length === 0 ? (
              <Card className="bg-white/[0.04] border-white/[0.08] p-12 text-center">
                <Calendar className="w-12 h-12 text-[#727CFF]/30 mx-auto mb-3" />
                <p className="text-white/50">No event attendance yet</p>
              </Card>
            ) : (
              <div className="space-y-2">
                {checkIns.map((ci, i) => {
                  const ev = eventMap[ci.event_id];
                  const hadRSVP = rsvps.some(r => r.event_id === ci.event_id);
                  const guests = guestEntries.filter(g => g.event_id === ci.event_id);
                  return (
                    <Card key={i} className="bg-white/[0.04] border-white/[0.08] p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h4 className="text-white font-semibold text-sm">{getEventName(ci.event_id)}</h4>
                          <div className="flex items-center gap-3 mt-1 text-xs text-white/40">
                            {ci.check_in_time && (
                              <span className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {format(new Date(ci.check_in_time), "MMM d, yyyy h:mm a")}
                              </span>
                            )}
                            {ci.check_in_method && (
                              <span className="text-[#727CFF]">{ci.check_in_method}</span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {hadRSVP && <Badge className="bg-blue-500/20 text-blue-400 border-0 text-xs">RSVP'd</Badge>}
                          <Badge className="bg-green-500/20 text-green-400 border-0 text-xs">Attended</Badge>
                        </div>
                      </div>
                      {guests.length > 0 && (
                        <div className="mt-2 pt-2 border-t border-white/[0.06]">
                          <p className="text-white/40 text-xs mb-1">Guests ({guests.length}):</p>
                          <div className="flex flex-wrap gap-1">
                            {guests.map((g, gi) => (
                              <Badge key={gi} className="bg-purple-500/20 text-purple-300 border-0 text-xs">
                                {g.guest_name}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Orders Tab */}
          <TabsContent value="orders">
            {orders.length === 0 ? (
              <Card className="bg-white/[0.04] border-white/[0.08] p-12 text-center">
                <ShoppingCart className="w-12 h-12 text-[#727CFF]/30 mx-auto mb-3" />
                <p className="text-white/50">No orders yet</p>
              </Card>
            ) : (
              <div className="space-y-2">
                {orders.map((order, i) => (
                  <Card key={i} className="bg-white/[0.04] border-white/[0.08] p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-white font-semibold text-sm">
                          Order #{order.order_number || "—"}
                        </h4>
                        <p className="text-white/40 text-xs mt-0.5">
                          {order.created_date && format(new Date(order.created_date), "MMM d, yyyy h:mm a")}
                          {order.payment_method && ` · ${order.payment_method}`}
                        </p>
                        {order.items && Array.isArray(order.items) && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {order.items.map((item, ii) => (
                              <span key={ii} className="text-white/50 text-xs">
                                {item.name || item.title}{item.quantity > 1 ? ` ×${item.quantity}` : ""}
                                {ii < order.items.length - 1 ? "," : ""}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-white font-bold">${(order.total || 0).toFixed(2)}</div>
                        <Badge className={`text-xs border-0 ${
                          order.status === "completed" ? "bg-green-500/20 text-green-400" :
                          order.status === "refunded" ? "bg-red-500/20 text-red-400" :
                          "bg-yellow-500/20 text-yellow-400"
                        }`}>
                          {order.status || "pending"}
                        </Badge>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Subscriptions Tab */}
          <TabsContent value="subscriptions">
            {subscriptions.length === 0 ? (
              <Card className="bg-white/[0.04] border-white/[0.08] p-12 text-center">
                <CreditCard className="w-12 h-12 text-[#727CFF]/30 mx-auto mb-3" />
                <p className="text-white/50">No subscription history</p>
              </Card>
            ) : (
              <div className="space-y-2">
                {subscriptions.map((sub, i) => (
                  <Card key={i} className="bg-white/[0.04] border-white/[0.08] p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-white font-semibold text-sm">
                          {TIER_LABELS[sub.membership_tier] || sub.membership_tier} Membership
                        </h4>
                        <p className="text-white/40 text-xs mt-0.5">
                          ${(sub.amount || 0).toFixed(2)}/{sub.billing_cycle || "month"}
                          {sub.start_date && ` · Started ${format(new Date(sub.start_date), "MMM d, yyyy")}`}
                        </p>
                        {sub.end_date && (
                          <p className="text-white/30 text-xs">
                            {sub.status === "active" ? "Renews" : "Ended"}: {format(new Date(sub.end_date), "MMM d, yyyy")}
                          </p>
                        )}
                      </div>
                      <Badge className={`text-xs border-0 ${
                        sub.status === "active" ? "bg-green-500/20 text-green-400" :
                        sub.status === "cancelled" ? "bg-red-500/20 text-red-400" :
                        sub.status === "expired" ? "bg-gray-500/20 text-gray-400" :
                        "bg-yellow-500/20 text-yellow-400"
                      }`}>
                        {sub.status || "pending"}
                      </Badge>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Circle.so Tab */}
          {member.circle_so_id && (
            <TabsContent value="circle">
              {(() => {
                const cp = member.circle_profile || {};
                const gs = cp.gamification_stats || {};
                const socials = [
                  cp.website && { label: "Website", url: cp.website, icon: Globe },
                  cp.twitter && { label: "Twitter", url: cp.twitter, icon: ExternalLink },
                  cp.instagram && { label: "Instagram", url: cp.instagram, icon: ExternalLink },
                  cp.linkedin && { label: "LinkedIn", url: cp.linkedin, icon: ExternalLink },
                  cp.facebook && { label: "Facebook", url: cp.facebook, icon: ExternalLink },
                ].filter(Boolean);
                return (
                  <>
                    {/* Profile snapshot */}
                    <Card className="bg-gradient-to-br from-cyan-500/10 to-[#3210FC]/10 border-cyan-500/20 p-5 mb-3">
                      <div className="flex items-start gap-4 flex-wrap">
                        {(cp.avatar_url || member.profile_photo_url) ? (
                          <img src={cp.avatar_url || member.profile_photo_url} alt={cp.name} className="w-16 h-16 rounded-full object-cover" />
                        ) : (
                          <div className="w-16 h-16 rounded-full bg-cyan-500/30 flex items-center justify-center text-white text-xl font-bold">
                            {(cp.name || member.full_name || "?").charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="flex-1 min-w-[200px]">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-white text-lg font-semibold">{cp.name || member.full_name}</h3>
                            {cp.active && <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-500/30 text-[10px]">Active</Badge>}
                            {cp.profile_url && (
                              <a href={cp.profile_url} target="_blank" rel="noreferrer" className="text-cyan-400 text-xs hover:underline inline-flex items-center gap-1">
                                Profile <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                          {cp.headline && <p className="text-cyan-200 text-sm mt-1">{cp.headline}</p>}
                          <div className="flex flex-wrap gap-3 mt-2 text-white/60 text-xs">
                            {cp.location && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{cp.location}</span>}
                            {cp.profession && <span>· {cp.profession}</span>}
                            {cp.company && <span>· {cp.company}</span>}
                            {cp.birthday && <span>· 🎂 {cp.birthday}</span>}
                          </div>
                        </div>
                      </div>
                      {cp.bio && (
                        <div className="mt-4 pt-4 border-t border-white/10">
                          <p className="text-white/70 text-sm whitespace-pre-line leading-relaxed">{cp.bio}</p>
                        </div>
                      )}
                      {socials.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-3">
                          {socials.map(s => (
                            <a key={s.label} href={s.url} target="_blank" rel="noreferrer" className="text-xs bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] px-2 py-1 rounded inline-flex items-center gap-1 text-cyan-300">
                              <s.icon className="w-3 h-3" /> {s.label}
                            </a>
                          ))}
                        </div>
                      )}
                    </Card>

                    {/* Stats grid: Circle + activity */}
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-4">
                      <Card className="bg-white/[0.03] border-white/[0.08] p-3">
                        <div className="text-white/50 text-[10px] uppercase tracking-wider mb-1">Posts (Circle)</div>
                        <div className="text-white text-2xl font-bold">{cp.posts_count ?? circlePosts.length}</div>
                      </Card>
                      <Card className="bg-white/[0.03] border-white/[0.08] p-3">
                        <div className="text-white/50 text-[10px] uppercase tracking-wider mb-1">Comments</div>
                        <div className="text-white text-2xl font-bold">{cp.comments_count ?? 0}</div>
                      </Card>
                      <Card className="bg-white/[0.03] border-white/[0.08] p-3">
                        <div className="text-white/50 text-[10px] uppercase tracking-wider mb-1">Level</div>
                        <div className="text-white text-2xl font-bold">{gs.current_level || 1}</div>
                        <div className="text-white/40 text-[10px]">{gs.current_level_name || ""}</div>
                      </Card>
                      <Card className="bg-white/[0.03] border-white/[0.08] p-3">
                        <div className="text-white/50 text-[10px] uppercase tracking-wider mb-1">Points</div>
                        <div className="text-white text-2xl font-bold">{gs.total_points ?? 0}</div>
                        <div className="text-white/40 text-[10px]">{gs.points_to_next_level ? `${gs.points_to_next_level} to next` : ""}</div>
                      </Card>
                      <Card className="bg-white/[0.03] border-white/[0.08] p-3">
                        <div className="text-white/50 text-[10px] uppercase tracking-wider mb-1">Last seen</div>
                        <div className="text-white text-sm font-bold">
                          {cp.last_seen_at ? formatDistanceToNow(new Date(cp.last_seen_at), { addSuffix: true }) : "—"}
                        </div>
                      </Card>
                      <Card className="bg-white/[0.03] border-white/[0.08] p-3">
                        <div className="text-white/50 text-[10px] uppercase tracking-wider mb-1">Joined Circle</div>
                        <div className="text-white text-sm font-bold">
                          {cp.created_at ? format(new Date(cp.created_at), "MMM d, yyyy") : "—"}
                        </div>
                      </Card>
                    </div>

                    {/* Tags / interests */}
                    {Array.isArray(cp.tags) && cp.tags.length > 0 && (
                      <Card className="bg-white/[0.03] border-white/[0.08] p-4 mb-3">
                        <div className="text-white/60 text-xs uppercase tracking-wider mb-2">Tags & interests</div>
                        <div className="flex flex-wrap gap-1.5">
                          {cp.tags.map((t, i) => (
                            <Badge key={i} className="bg-cyan-500/15 text-cyan-300 border-cyan-500/30 text-xs">{t}</Badge>
                          ))}
                        </div>
                      </Card>
                    )}

                    {/* Posts list */}
                    {circlePosts.length > 0 ? (
                      <>
                        <div className="text-white/60 text-xs uppercase tracking-wider mb-2 mt-4">Recent posts ({circlePosts.length})</div>
                        <div className="space-y-2">
                          {circlePosts.map(p => (
                            <Card key={p.id || p.circle_post_id} className="bg-white/[0.03] border-white/[0.08] p-4">
                              <div className="flex items-center gap-2 flex-wrap mb-1">
                                <Badge variant="outline" className="bg-white/[0.04] border-white/[0.1] text-white/70 text-[10px]">
                                  # {p.space_name}
                                </Badge>
                                {p.is_pinned && <Badge className="bg-amber-500/15 text-amber-400 border-amber-500/30 text-[10px]">Pinned</Badge>}
                                {p.published_at && (
                                  <span className="text-white/40 text-xs ml-auto">
                                    {formatDistanceToNow(new Date(p.published_at), { addSuffix: true })}
                                  </span>
                                )}
                              </div>
                              {p.title && <h4 className="text-white text-sm font-semibold">{p.title}</h4>}
                              {p.body_preview && <p className="text-white/60 text-xs mt-1 line-clamp-2">{p.body_preview}</p>}
                              <div className="flex items-center gap-3 mt-2 text-white/40 text-xs">
                                <span>♥ {p.likes_count || 0}</span>
                                <span>💬 {p.comments_count || 0}</span>
                              </div>
                            </Card>
                          ))}
                        </div>
                      </>
                    ) : (
                      <Card className="bg-white/[0.03] border-white/[0.08] p-6 text-center">
                        <p className="text-white/50 text-sm">No posts authored on Circle yet.</p>
                      </Card>
                    )}
                  </>
                );
              })()}
            </TabsContent>
          )}

          {/* Integrations Tab (admin/manager) */}
          {isManagerUp && (
            <TabsContent value="integrations">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Supabase auth user */}
                <Card className="bg-white/[0.04] border-white/[0.08] p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <User className="w-4 h-4 text-[#727CFF]" />
                    <h4 className="text-white font-semibold text-sm">Auth Account</h4>
                  </div>
                  {authUser ? (
                    <dl className="text-xs space-y-1">
                      <div className="flex justify-between"><dt className="text-white/40">User ID</dt><dd className="text-white/70 font-mono text-[10px] truncate max-w-[60%]">{authUser.id}</dd></div>
                      <div className="flex justify-between"><dt className="text-white/40">users.role</dt><dd className="text-white">{authUser.role || "member"}</dd></div>
                      <div className="flex justify-between"><dt className="text-white/40">Created</dt><dd className="text-white/70">{authUser.created_at && format(new Date(authUser.created_at), "MMM d, yyyy")}</dd></div>
                      <div className="flex justify-between"><dt className="text-white/40">Last sign-in</dt><dd className="text-white/70">{authUser.last_sign_in_at ? formatDistanceToNow(new Date(authUser.last_sign_in_at), { addSuffix: true }) : "Never"}</dd></div>
                      <div className="flex justify-between"><dt className="text-white/40">Push notifications</dt>
                        <dd>{authUser.expo_push_token
                          ? <Badge className="bg-green-500/20 text-green-300 border-0 text-[10px]">Opted in</Badge>
                          : <Badge className="bg-white/[0.06] text-white/40 border-0 text-[10px]">Not enabled</Badge>}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="text-white/40 text-xs">No linked Supabase auth user.</p>
                  )}
                </Card>

                {/* WordPress */}
                <Card className="bg-white/[0.04] border-white/[0.08] p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Globe className="w-4 h-4 text-[#727CFF]" />
                    <h4 className="text-white font-semibold text-sm">WordPress</h4>
                    {member.wordpress_id ? (
                      <Badge className="bg-green-500/20 text-green-300 border-0 text-[10px]">Linked</Badge>
                    ) : (
                      <Badge className="bg-white/[0.06] text-white/40 border-0 text-[10px]">Not linked</Badge>
                    )}
                  </div>
                  {member.wordpress_id ? (
                    <dl className="text-xs space-y-1">
                      <div className="flex justify-between"><dt className="text-white/40">WP User ID</dt><dd className="text-white font-mono">{member.wordpress_id}</dd></div>
                      {member.wordpress_username && (
                        <div className="flex justify-between"><dt className="text-white/40">Username</dt><dd className="text-white">{member.wordpress_username}</dd></div>
                      )}
                      {member.wordpress_membership && (
                        <div className="flex justify-between"><dt className="text-white/40">WP Membership</dt><dd className="text-white">{member.wordpress_membership}</dd></div>
                      )}
                      {member.last_synced_at && (
                        <div className="flex justify-between"><dt className="text-white/40">Last sync</dt><dd className="text-white/70">{formatDistanceToNow(new Date(member.last_synced_at), { addSuffix: true })}</dd></div>
                      )}
                    </dl>
                  ) : (
                    <p className="text-white/40 text-xs">Run WordPress sync to link this member.</p>
                  )}
                </Card>

                {/* Circle.so */}
                <Card className="bg-white/[0.04] border-white/[0.08] p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <MessageCircle className="w-4 h-4 text-[#727CFF]" />
                    <h4 className="text-white font-semibold text-sm">Circle.so</h4>
                    {member.circle_so_id ? (
                      <Badge className="bg-green-500/20 text-green-300 border-0 text-[10px]">Linked</Badge>
                    ) : (
                      <Badge className="bg-white/[0.06] text-white/40 border-0 text-[10px]">Not linked</Badge>
                    )}
                  </div>
                  {member.circle_so_id ? (
                    <dl className="text-xs space-y-1">
                      <div className="flex justify-between"><dt className="text-white/40">Circle ID</dt><dd className="text-white font-mono">{member.circle_so_id}</dd></div>
                      {member.circle_username && (
                        <div className="flex justify-between"><dt className="text-white/40">Username</dt><dd className="text-white">{member.circle_username}</dd></div>
                      )}
                      {member.circle_so_url && (
                        <a href={member.circle_so_url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[#727CFF] hover:text-white">
                          Open in Circle <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </dl>
                  ) : (
                    <p className="text-white/40 text-xs">No Circle community profile linked.</p>
                  )}
                </Card>

                {/* Addresses */}
                <Card className="bg-white/[0.04] border-white/[0.08] p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <MapPin className="w-4 h-4 text-[#727CFF]" />
                    <h4 className="text-white font-semibold text-sm">Saved Addresses ({addresses.length})</h4>
                  </div>
                  {addresses.length === 0 ? (
                    <p className="text-white/40 text-xs">None on file.</p>
                  ) : (
                    <div className="space-y-2">
                      {addresses.map((a) => (
                        <div key={a.id} className="text-xs text-white/70 leading-relaxed">
                          {a.is_default && <Badge className="bg-[#3210FC]/20 text-[#727CFF] border-0 text-[9px] mr-1">Default</Badge>}
                          <span className="text-white/40">{a.label || a.type || "address"}: </span>
                          {[a.line1, a.line2, a.city, a.state, a.postal_code, a.country].filter(Boolean).join(", ")}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            </TabsContent>
          )}

          {/* Messages Tab (admin/manager) */}
          {isManagerUp && (
            <TabsContent value="messages">
              {/* Compose */}
              <Card className="bg-white/[0.04] border-white/[0.08] p-4 mb-4">
                <div className="flex items-center gap-2 mb-3">
                  <Send className="w-4 h-4 text-[#727CFF]" />
                  <h4 className="text-white font-semibold text-sm">Send a direct message</h4>
                </div>
                <Input
                  placeholder="Subject"
                  value={dmSubject}
                  onChange={(e) => setDmSubject(e.target.value)}
                  className="bg-white/[0.04] border-white/10 text-white mb-2"
                />
                <Textarea
                  placeholder={`Message to ${member.full_name || email}...`}
                  value={dmBody}
                  onChange={(e) => setDmBody(e.target.value)}
                  className="bg-white/[0.04] border-white/10 text-white mb-2 min-h-[100px]"
                />
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    disabled={!dmSubject.trim() || !dmBody.trim() || sendDirectMessageMutation.isPending}
                    onClick={() => sendDirectMessageMutation.mutate(
                      { subject: dmSubject.trim(), message: dmBody.trim() },
                      { onSuccess: () => { setDmSubject(""); setDmBody(""); } }
                    )}
                    className="bg-[#3210FC] hover:bg-[#3210FC]/90"
                  >
                    {sendDirectMessageMutation.isPending ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Send className="w-3 h-3 mr-1" />}
                    Send email + notification
                  </Button>
                </div>
              </Card>

              {/* History */}
              {notifications.length === 0 ? (
                <Card className="bg-white/[0.04] border-white/[0.08] p-12 text-center">
                  <Bell className="w-12 h-12 text-[#727CFF]/30 mx-auto mb-3" />
                  <p className="text-white/50">No notifications sent yet</p>
                </Card>
              ) : (
                <div className="space-y-2">
                  {notifications.map((n) => (
                    <Card key={n.id} className="bg-white/[0.03] border-white/[0.06] p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <Badge className="bg-[#3210FC]/20 text-[#727CFF] border-0 text-[10px]">{n.type || "system"}</Badge>
                            <span className="text-white text-sm font-medium truncate">{n.title}</span>
                          </div>
                          {n.message && <p className="text-white/50 text-xs mt-1 line-clamp-2">{n.message}</p>}
                          <div className="flex gap-2 mt-1 text-[10px] text-white/30">
                            {n.email_sent && <span>✉ email</span>}
                            {n.push_sent && <span>📱 push</span>}
                            <span className={n.is_read || n.read ? "text-green-400" : "text-yellow-400"}>
                              {n.is_read || n.read ? "read" : "unread"}
                            </span>
                          </div>
                        </div>
                        <div className="text-white/30 text-[10px] shrink-0 text-right">
                          {n.created_date && formatDistanceToNow(new Date(n.created_date), { addSuffix: true })}
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          )}

          {/* Info & Notes Tab (admin/manager) */}
          {isManagerUp && (
            <TabsContent value="info">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                {/* Profile fields */}
                <Card className="bg-white/[0.04] border-white/[0.08] p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <User className="w-4 h-4 text-[#727CFF]" />
                    <h4 className="text-white font-semibold text-sm">Profile</h4>
                  </div>
                  <dl className="text-xs space-y-1.5">
                    <div className="flex justify-between gap-2"><dt className="text-white/40">Member ID</dt><dd className="text-white/70 font-mono text-[10px] truncate">{member.id}</dd></div>
                    <div className="flex justify-between gap-2"><dt className="text-white/40">Email</dt><dd className="text-white truncate">{email}</dd></div>
                    {member.phone && <div className="flex justify-between gap-2"><dt className="text-white/40">Phone</dt><dd className="text-white">{member.phone}</dd></div>}
                    {member.birthday && <div className="flex justify-between gap-2"><dt className="text-white/40">Birthday</dt><dd className="text-white">{format(new Date(member.birthday), "MMM d, yyyy")}</dd></div>}
                    {member.joined_date && <div className="flex justify-between gap-2"><dt className="text-white/40">Joined</dt><dd className="text-white">{format(new Date(member.joined_date), "MMM d, yyyy")}</dd></div>}
                    {member.referral_code && <div className="flex justify-between gap-2"><dt className="text-white/40">Referral code</dt><dd className="text-white font-mono">{member.referral_code}</dd></div>}
                    {member.referred_by && <div className="flex justify-between gap-2"><dt className="text-white/40">Referred by</dt><dd className="text-white truncate">{member.referred_by}</dd></div>}
                  </dl>
                </Card>

                {/* Assessment */}
                {member.assessment_completed || member.assessment_data ? (
                  <Card className="bg-white/[0.04] border-white/[0.08] p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <FileText className="w-4 h-4 text-[#727CFF]" />
                      <h4 className="text-white font-semibold text-sm">Onboarding Assessment</h4>
                      {member.assessment_completed && (
                        <Badge className="bg-green-500/20 text-green-300 border-0 text-[10px]">Completed</Badge>
                      )}
                    </div>
                    {member.assessment_data && typeof member.assessment_data === "object" ? (
                      <dl className="text-xs space-y-1.5">
                        {Object.entries(member.assessment_data).map(([k, v]) => (
                          <div key={k} className="flex justify-between gap-2">
                            <dt className="text-white/40 capitalize">{k.replace(/_/g, " ")}</dt>
                            <dd className="text-white text-right break-words max-w-[60%]">
                              {Array.isArray(v) ? v.join(", ") : String(v ?? "—")}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    ) : (
                      <p className="text-white/40 text-xs">No structured data captured.</p>
                    )}
                  </Card>
                ) : (
                  <Card className="bg-white/[0.04] border-white/[0.08] p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <AlertCircle className="w-4 h-4 text-yellow-400" />
                      <h4 className="text-white font-semibold text-sm">Assessment</h4>
                    </div>
                    <p className="text-white/40 text-xs">Member has not completed onboarding assessment.</p>
                  </Card>
                )}
              </div>

              {/* Editable staff notes */}
              <Card className="bg-white/[0.04] border-white/[0.08] p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#727CFF]" />
                    <h4 className="text-white font-semibold text-sm">Staff Notes</h4>
                    <Badge className="bg-white/[0.06] text-white/50 border-0 text-[10px]">Internal</Badge>
                  </div>
                  {!notesEditing ? (
                    <Button size="sm" variant="ghost" onClick={() => setNotesEditing(true)} className="text-[#727CFF] hover:text-white h-7">
                      Edit
                    </Button>
                  ) : (
                    <div className="flex gap-2">
                      <Button size="sm" variant="ghost" onClick={() => { setNotesEditing(false); setNotesDraft(member.notes || ""); }} className="text-white/50 hover:text-white h-7">
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        disabled={updateNotesMutation.isPending}
                        onClick={() => updateNotesMutation.mutate(notesDraft)}
                        className="bg-[#3210FC] hover:bg-[#3210FC]/90 h-7"
                      >
                        {updateNotesMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <><Save className="w-3 h-3 mr-1" />Save</>}
                      </Button>
                    </div>
                  )}
                </div>
                {notesEditing ? (
                  <Textarea
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    placeholder="Notes about this member (only visible to staff)"
                    className="bg-white/[0.04] border-white/10 text-white min-h-[120px]"
                  />
                ) : (
                  <p className="text-white/60 text-sm whitespace-pre-wrap">
                    {member.notes || <span className="text-white/30 italic">No notes yet.</span>}
                  </p>
                )}
              </Card>
            </TabsContent>
          )}
        </Tabs>
      </div>
    </div>
  );
}

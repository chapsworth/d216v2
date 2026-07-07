import React, { useMemo, useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/AuthContext";
import { hasRole } from "@/lib/roles";
import { motion } from "framer-motion";
import { format, subDays, startOfDay, eachDayOfInterval } from "date-fns";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, LineChart, Line,
  PieChart, Pie, Cell, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
  ComposedChart,
} from "recharts";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  TrendingUp, Users, Calendar, CheckCircle2, Crown, Gift,
  Ticket, BarChart3, ArrowUpRight, ArrowDownRight, Sparkles, Download,
  Activity, AlertTriangle, Plug, HeartHandshake, RefreshCw, ExternalLink,
  DollarSign, MessageCircle,
} from "lucide-react";

// CSV helper.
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

// District 216 brand palette for charts.
const CHART_COLORS = {
  primary: "#3210FC",
  primarySoft: "#727CFF",
  emerald: "#10B981",
  amber: "#F59E0B",
  rose: "#F43F5E",
  cyan: "#06B6D4",
  purple: "#A855F7",
  slate: "#64748B",
};
const PIE_COLORS = [
  CHART_COLORS.primary,
  CHART_COLORS.emerald,
  CHART_COLORS.amber,
  CHART_COLORS.cyan,
  CHART_COLORS.purple,
  CHART_COLORS.rose,
];

const TIER_LABELS = { online: "Online", tdh: "TDH", marquee: "Marquee", business: "Business" };
const RANGES = [
  { id: "7d",  label: "7d",   days: 7  },
  { id: "30d", label: "30d",  days: 30 },
  { id: "90d", label: "90d",  days: 90 },
  { id: "1y",  label: "1 yr", days: 365 },
  { id: "all", label: "All",  days: null },
];

function formatNum(n) {
  if (n == null) return "0";
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  return String(n);
}

function StatCard({ icon: Icon, label, value, sublabel, accent, delta, to, onClick }) {
  const inner = (
    <Card
      className={`bg-gradient-to-br from-white/[0.04] to-transparent border-white/[0.08] p-4 transition-all ${
        to || onClick ? "hover:bg-white/[0.07] hover:border-[#3210FC]/40 cursor-pointer" : ""
      }`}
    >
      <div className="flex items-start justify-between mb-3">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${accent || 'bg-[#3210FC]/15 text-[#727CFF]'}`}>
          <Icon className="w-5 h-5" />
        </div>
        {delta != null && (
          <div className={`flex items-center gap-0.5 text-xs font-semibold ${delta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {delta >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
            {Math.abs(delta).toFixed(0)}%
          </div>
        )}
        {(to || onClick) && delta == null && (
          <ExternalLink className="w-3 h-3 text-white/30" />
        )}
      </div>
      <div className="text-2xl font-bold text-white tracking-tight">{formatNum(value)}</div>
      <div className="text-[11px] text-white/50 uppercase tracking-wider mt-0.5">{label}</div>
      {sublabel && <div className="text-[10px] text-white/40 mt-1">{sublabel}</div>}
    </Card>
  );
  if (to) return <Link to={to}>{inner}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className="text-left w-full">{inner}</button>;
  return inner;
}

function ChartCard({ title, subtitle, children, action }) {
  return (
    <Card className="bg-gradient-to-br from-white/[0.04] to-transparent border-white/[0.08] p-5">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-white font-semibold text-sm">{title}</h3>
          {subtitle && <p className="text-white/40 text-xs mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}

const tooltipStyle = {
  contentStyle: {
    backgroundColor: "rgba(15,15,25,0.95)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: "8px",
    color: "white",
    fontSize: "12px",
  },
  labelStyle: { color: "rgba(255,255,255,0.6)", fontSize: "11px" },
  itemStyle: { color: "white" },
};

export default function Analytics() {
  const { user } = useAuth();
  const [range, setRange] = useState("30d");
  const cutoff = useMemo(() => {
    const r = RANGES.find((x) => x.id === range);
    return r?.days ? subDays(new Date(), r.days) : null;
  }, [range]);

  const isStaff = user && hasRole(user, "manager");

  // ── Data ────────────────────────────────────────────────────────
  const REFETCH = 60_000; // live refresh every 60s

  const { data: history = [], isLoading: l1 } = useQuery({
    queryKey: ["analytics-history", range],
    queryFn: async () => {
      let q = supabase
        .from("attendance_history")
        .select("*")
        .order("check_in_time", { ascending: false })
        .limit(5000);
      if (cutoff) q = q.gte("check_in_time", cutoff.toISOString());
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  const { data: eventSummary = [], isLoading: l2 } = useQuery({
    queryKey: ["analytics-events", range],
    queryFn: async () => {
      let q = supabase.from("event_attendance_summary").select("*").order("date", { ascending: false }).limit(500);
      if (cutoff) q = q.gte("date", cutoff.toISOString());
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  const { data: engagement = [], isLoading: l3 } = useQuery({
    queryKey: ["analytics-engagement"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("member_engagement")
        .select("*")
        .order("lifetime_check_ins", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  // New analytics streams
  const { data: integrationHealth = [] } = useQuery({
    queryKey: ["analytics-integration-health"],
    queryFn: async () => {
      const { data, error } = await supabase.from("integration_health").select("*");
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  const { data: recentSyncs = [] } = useQuery({
    queryKey: ["analytics-recent-syncs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sync_logs")
        .select("*")
        .order("started_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  const { data: compsRows = [] } = useQuery({
    queryKey: ["analytics-comps", range],
    queryFn: async () => {
      let q = supabase.from("comps_history").select("*").order("created_date", { ascending: false }).limit(2000);
      if (cutoff) q = q.gte("created_date", cutoff.toISOString());
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  const { data: guestsRows = [] } = useQuery({
    queryKey: ["analytics-guests", range],
    queryFn: async () => {
      let q = supabase.from("guests_history").select("*").order("created_date", { ascending: false }).limit(2000);
      if (cutoff) q = q.gte("created_date", cutoff.toISOString());
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  const { data: membershipRows = [] } = useQuery({
    queryKey: ["analytics-membership"],
    queryFn: async () => {
      const { data, error } = await supabase.from("membership_summary").select("*");
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  const { data: revenueRows = [] } = useQuery({
    queryKey: ["analytics-revenue"],
    queryFn: async () => {
      const { data, error } = await supabase.from("subscription_revenue").select("*");
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  const { data: volunteerRows = [] } = useQuery({
    queryKey: ["analytics-volunteers", range],
    queryFn: async () => {
      let q = supabase.from("volunteer_summary").select("*").order("event_date", { ascending: false }).limit(200);
      if (cutoff) q = q.gte("event_date", cutoff.toISOString());
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  const { data: signInsRows = [] } = useQuery({
    queryKey: ["analytics-sign-ins", range],
    queryFn: async () => {
      let q = supabase
        .from("sign_ins")
        .select("sign_in_type, source, checked_in_at, event_id")
        .order("checked_in_at", { ascending: false })
        .limit(2000);
      if (cutoff) q = q.gte("checked_in_at", cutoff.toISOString());
      const { data } = await q;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  const { data: circleMembersRaw = [] } = useQuery({
    queryKey: ["analytics-circle-members"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("members")
        .select("id, full_name, email, profile_photo_url, circle_so_id, last_sync_date, interests, circle_profile");
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });
  const { data: circleSpacesRows = [] } = useQuery({
    queryKey: ["analytics-circle-spaces"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("circle_spaces")
        .select("name, member_count, post_count, is_private");
      if (error) throw error;
      return data || [];
    },
    enabled: !!isStaff,
    refetchInterval: REFETCH,
  });

  // ── Derivations ─────────────────────────────────────────────────
  const totals = useMemo(() => {
    const checkIns = history.length;
    const uniqueAttendees = new Set(history.map((h) => h.user_email?.toLowerCase()).filter(Boolean)).size;
    const events = new Set(history.map((h) => h.event_id)).size;
    const guests = history.filter((h) => h.attendee_kind === "guest").length;
    const comps = history.filter((h) => h.attendee_kind === "comp").length;
    const vips = history.filter((h) => h.is_vip).length;
    return { checkIns, uniqueAttendees, events, guests, comps, vips };
  }, [history]);

  // Daily check-in trend
  const dailyTrend = useMemo(() => {
    if (!cutoff) {
      // "All" — bucket by month if many days
      const buckets = new Map();
      history.forEach((h) => {
        const key = format(new Date(h.check_in_time), "MMM yyyy");
        buckets.set(key, (buckets.get(key) || 0) + 1);
      });
      return Array.from(buckets.entries()).map(([label, count]) => ({ label, count })).reverse();
    }
    const days = eachDayOfInterval({ start: cutoff, end: new Date() });
    const buckets = new Map(days.map((d) => [format(d, "yyyy-MM-dd"), 0]));
    history.forEach((h) => {
      const k = format(new Date(h.check_in_time), "yyyy-MM-dd");
      if (buckets.has(k)) buckets.set(k, buckets.get(k) + 1);
    });
    return Array.from(buckets.entries()).map(([key, count]) => ({
      label: format(new Date(key), days.length <= 14 ? "MMM d" : "MMM d"),
      count,
    }));
  }, [history, cutoff]);

  // Tier distribution
  const tierData = useMemo(() => {
    const counts = {};
    history.forEach((h) => {
      const tier = h.membership_tier || (h.attendee_kind !== "member" ? h.attendee_kind : "unknown");
      counts[tier] = (counts[tier] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([k, v]) => ({ name: TIER_LABELS[k] || k.charAt(0).toUpperCase() + k.slice(1), value: v }))
      .sort((a, b) => b.value - a.value);
  }, [history]);

  // Method (manual / qr / kiosk) distribution
  const methodData = useMemo(() => {
    const counts = {};
    history.forEach((h) => {
      const m = h.check_in_method || "manual";
      counts[m] = (counts[m] || 0) + 1;
    });
    return Object.entries(counts).map(([k, v]) => ({
      name: k === "qr_code" ? "QR" : k.charAt(0).toUpperCase() + k.slice(1),
      value: v,
    }));
  }, [history]);

  // Hour-of-day pattern
  const hourPattern = useMemo(() => {
    const hours = Array.from({ length: 24 }, (_, h) => ({ hour: h, count: 0 }));
    history.forEach((h) => {
      const hr = new Date(h.check_in_time).getHours();
      hours[hr].count += 1;
    });
    return hours.map((h) => ({ label: `${h.hour}`, count: h.count }));
  }, [history]);

  // Top events by attendance
  const topEvents = useMemo(() => {
    return eventSummary
      .filter((e) => e.total_checked_in > 0)
      .sort((a, b) => (b.total_checked_in || 0) - (a.total_checked_in || 0))
      .slice(0, 8);
  }, [eventSummary]);

  // Top members by lifetime check-ins
  const topMembers = useMemo(() => engagement.slice(0, 10), [engagement]);

  // ── Rewards-tier classification ────────────────────────────────
  // Maps lifetime check-ins → reward tier so staff can quickly see who's
  // earned what. Tweak thresholds in one place.
  const REWARD_TIERS = [
    { id: "platinum", label: "Platinum", min: 40, color: "bg-purple-500/20 text-purple-300 border-purple-400/30" },
    { id: "gold",     label: "Gold",     min: 20, color: "bg-amber-500/20 text-amber-300 border-amber-400/30" },
    { id: "silver",   label: "Silver",   min: 10, color: "bg-slate-300/20 text-slate-200 border-slate-300/30" },
    { id: "bronze",   label: "Bronze",   min: 5,  color: "bg-orange-700/30 text-orange-300 border-orange-500/30" },
    { id: "none",     label: "—",        min: 0,  color: "bg-white/5 text-white/40 border-white/10" },
  ];
  const rewardTierFor = (checkIns = 0) =>
    REWARD_TIERS.find((t) => checkIns >= t.min) || REWARD_TIERS[REWARD_TIERS.length - 1];

  // Loyalty leaderboard: ranked, with frequency + days-since-last-visit.
  const loyaltyLeaderboard = useMemo(() => {
    const now = Date.now();
    return engagement
      .filter((m) => (m.lifetime_check_ins || 0) > 0)
      .map((m) => {
        const first = m.first_check_in ? new Date(m.first_check_in).getTime() : now;
        const last  = m.last_check_in  ? new Date(m.last_check_in).getTime()  : null;
        const monthsActive = Math.max(1, Math.round((now - first) / (1000 * 60 * 60 * 24 * 30)));
        const visitsPerMonth = (m.lifetime_check_ins || 0) / monthsActive;
        const daysSinceLast = last ? Math.floor((now - last) / (1000 * 60 * 60 * 24)) : null;
        const tier = rewardTierFor(m.lifetime_check_ins);
        return {
          ...m,
          months_active: monthsActive,
          visits_per_month: Math.round(visitsPerMonth * 10) / 10,
          days_since_last: daysSinceLast,
          reward_tier: tier.id,
          reward_tier_label: tier.label,
          reward_tier_color: tier.color,
        };
      })
      .sort((a, b) => (b.lifetime_check_ins || 0) - (a.lifetime_check_ins || 0));
  }, [engagement]);

  // Reward-tier distribution for a quick chart
  const rewardTierCounts = useMemo(() => {
    const counts = Object.fromEntries(REWARD_TIERS.map((t) => [t.id, 0]));
    loyaltyLeaderboard.forEach((m) => { counts[m.reward_tier] = (counts[m.reward_tier] || 0) + 1; });
    // Drop the 'none' bucket from the chart so it's not visually dominant; keep meaningful tiers.
    return REWARD_TIERS
      .filter((t) => t.id !== "none")
      .map((t) => ({ name: t.label, value: counts[t.id] || 0 }));
  }, [loyaltyLeaderboard]);

  // Lapsed regulars: people with 5+ lifetime visits who haven't shown up in 60+ days.
  // Prime targets for "we miss you" + reward outreach.
  const lapsedRegulars = useMemo(() =>
    loyaltyLeaderboard
      .filter((m) => (m.lifetime_check_ins || 0) >= 5 && (m.days_since_last ?? 0) >= 60)
      .slice(0, 20),
    [loyaltyLeaderboard]
  );

  // Sign-ins: source/type breakdowns for Insights section
  const signInsInsights = useMemo(() => {
    const total = signInsRows.length;
    const byType = {};
    const bySource = {};
    signInsRows.forEach((s) => {
      byType[s.sign_in_type] = (byType[s.sign_in_type] || 0) + 1;
      bySource[s.source]     = (bySource[s.source]     || 0) + 1;
    });
    const walkIns = byType.walk_in || 0;
    const walkInPct = total > 0 ? Math.round((walkIns / total) * 100) : 0;
    const sourceData = Object.entries(bySource).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
    const typeData   = Object.entries(byType).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
    return { total, walkIns, walkInPct, sourceData, typeData };
  }, [signInsRows]);

  // Last-3-events avg attendance
  const last3AvgAttendance = useMemo(() => {
    const sorted = [...eventSummary].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 3);
    if (!sorted.length) return 0;
    return Math.round(sorted.reduce((s, e) => s + (e.total_checked_in || 0), 0) / sorted.length);
  }, [eventSummary]);

  // Volunteer events with low fill rate (<70%)
  const volunteerShortageCount = useMemo(() =>
    volunteerRows.filter((v) => {
      const scheduled = v.volunteers_scheduled ?? v.total_volunteers ?? 0;
      const filled = v.volunteers_checked_in ?? v.checked_in ?? 0;
      return scheduled > 0 && filled / scheduled < 0.7;
    }).length,
    [volunteerRows]
  );

  // Cohort retention: signup-month cohorts × % returning in window
  const cohortData = useMemo(() => {
    if (!engagement.length) return [];
    const now = new Date();
    const recent30 = subDays(now, 30).getTime();
    const recent90 = subDays(now, 90).getTime();
    const buckets = new Map(); // monthKey -> { total, active30, active90 }
    engagement.forEach((m) => {
      const seed = m.first_check_in || m.joined_date;
      if (!seed) return;
      const d = new Date(seed);
      if (isNaN(d.getTime())) return;
      const key = format(d, "yyyy-MM");
      const b = buckets.get(key) || { total: 0, active30: 0, active90: 0 };
      b.total += 1;
      const last = m.last_check_in ? new Date(m.last_check_in).getTime() : 0;
      if (last >= recent30) b.active30 += 1;
      if (last >= recent90) b.active90 += 1;
      buckets.set(key, b);
    });
    return Array.from(buckets.entries())
      .map(([month, b]) => ({
        month,
        label: format(new Date(month + "-01"), "MMM yyyy"),
        total: b.total,
        retention30: b.total ? Math.round((b.active30 / b.total) * 100) : 0,
        retention90: b.total ? Math.round((b.active90 / b.total) * 100) : 0,
      }))
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-12);
  }, [engagement]);

  // Period-over-period delta
  const periodDelta = useMemo(() => {
    if (!cutoff || history.length === 0) return null;
    const half = (Date.now() + cutoff.getTime()) / 2;
    let recent = 0, prior = 0;
    history.forEach((h) => {
      const t = new Date(h.check_in_time).getTime();
      if (t >= half) recent += 1; else prior += 1;
    });
    if (prior === 0) return null;
    return ((recent - prior) / prior) * 100;
  }, [history, cutoff]);

  // Comps & guests derivations
  const compsByReason = useMemo(() => {
    const counts = {};
    compsRows.forEach((c) => {
      const r = c.reason || "Unspecified";
      counts[r] = (counts[r] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [compsRows]);

  const guestsByTier = useMemo(() => {
    const counts = {};
    guestsRows.forEach((g) => {
      const t = g.sponsor_tier || "none";
      counts[t] = (counts[t] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({
      name: TIER_LABELS[name] || name,
      value,
    })).sort((a, b) => b.value - a.value);
  }, [guestsRows]);

  const compsTopApprovers = useMemo(() => {
    const counts = {};
    compsRows.forEach((c) => {
      const a = c.approved_by || "unknown";
      counts[a] = (counts[a] || 0) + 1;
    });
    return Object.entries(counts).map(([email, count]) => ({ email, count }))
      .sort((a, b) => b.count - a.count).slice(0, 8);
  }, [compsRows]);

  // Membership derivations
  const totalActiveMembers = useMemo(
    () => membershipRows.reduce((s, r) => s + (Number(r.member_count) || 0), 0),
    [membershipRows]
  );
  const totalActiveSubscribers = useMemo(
    () => membershipRows.reduce((s, r) => s + (Number(r.active_subscribers) || 0), 0),
    [membershipRows]
  );

  // Circle derivations
  const circleStats = useMemo(() => {
    const synced = circleMembersRaw.filter(m => m.circle_so_id);
    const lastSync = synced
      .map(m => m.last_sync_date)
      .filter(Boolean)
      .sort()
      .pop() || null;
    const interestCounts = new Map();
    let withInterests = 0;
    synced.forEach(m => {
      const tags = Array.isArray(m.interests) ? m.interests : [];
      if (tags.length > 0) withInterests += 1;
      tags.forEach(tag => {
        const key = String(tag).trim();
        if (!key) return;
        interestCounts.set(key, (interestCounts.get(key) || 0) + 1);
      });
    });
    const topInterests = [...interestCounts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    // Gamification + activity metrics from circle_profile JSONB
    const cutoff7 = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const cutoff30 = Date.now() - 30 * 24 * 60 * 60 * 1000;
    let totalPoints = 0, totalPosts = 0, totalComments = 0, active7 = 0, active30 = 0;
    const locationCounts = new Map();
    const topByPoints = [];
    const topByPosts = [];
    synced.forEach(m => {
      const cp = m.circle_profile || {};
      const gs = cp.gamification_stats || {};
      const points = Number(gs.total_points) || 0;
      const posts = Number(cp.posts_count) || 0;
      const comments = Number(cp.comments_count) || 0;
      totalPoints += points;
      totalPosts += posts;
      totalComments += comments;
      if (cp.last_seen_at) {
        const t = new Date(cp.last_seen_at).getTime();
        if (t > cutoff7) active7 += 1;
        if (t > cutoff30) active30 += 1;
      }
      if (cp.location) {
        const loc = String(cp.location).split(",")[0].trim();
        if (loc) locationCounts.set(loc, (locationCounts.get(loc) || 0) + 1);
      }
      if (points > 0) topByPoints.push({ id: m.id, name: m.full_name || cp.name, avatar: cp.avatar_url || m.profile_photo_url, points, level: gs.current_level || 1 });
      if (posts > 0) topByPosts.push({ id: m.id, name: m.full_name || cp.name, avatar: cp.avatar_url || m.profile_photo_url, posts, comments });
    });
    topByPoints.sort((a, b) => b.points - a.points);
    topByPosts.sort((a, b) => b.posts - a.posts);
    const topLocations = [...locationCounts.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    return {
      total: circleMembersRaw.length,
      synced: synced.length,
      lastSync,
      withInterests,
      topInterests,
      totalPoints,
      totalPosts,
      totalComments,
      active7,
      active30,
      topByPoints: topByPoints.slice(0, 8),
      topByPosts: topByPosts.slice(0, 8),
      topLocations,
    };
  }, [circleMembersRaw]);

  const circleSpaceTotals = useMemo(() => {
    const totalMembers = circleSpacesRows.reduce((s, r) => s + (Number(r.member_count) || 0), 0);
    const totalPosts = circleSpacesRows.reduce((s, r) => s + (Number(r.post_count) || 0), 0);
    return {
      spaces: circleSpacesRows.length,
      privateSpaces: circleSpacesRows.filter(r => r.is_private).length,
      totalMembers,
      totalPosts,
    };
  }, [circleSpacesRows]);
  const monthlyRecurring = useMemo(
    () => revenueRows.reduce((s, r) => s + (Number(r.monthly_revenue) || 0), 0),
    [revenueRows]
  );
  const tierRevenue = useMemo(() => {
    const acc = {};
    revenueRows.forEach((r) => {
      const k = r.tier || "unknown";
      acc[k] = (acc[k] || 0) + (Number(r.monthly_revenue) || 0);
    });
    return Object.entries(acc).map(([tier, mrr]) => ({
      tier: TIER_LABELS[tier] || tier,
      mrr: Math.round(mrr * 100) / 100,
    })).sort((a, b) => b.mrr - a.mrr);
  }, [revenueRows]);

  // Volunteer derivations
  const volunteerTotals = useMemo(() => {
    return volunteerRows.reduce((acc, r) => {
      acc.shifts += Number(r.shift_count) || 0;
      acc.positions += Number(r.positions_total) || 0;
      acc.filled += Number(r.positions_filled) || 0;
      acc.completed += Number(r.assignments_completed) || 0;
      acc.noShow += Number(r.assignments_no_show) || 0;
      return acc;
    }, { shifts: 0, positions: 0, filled: 0, completed: 0, noShow: 0 });
  }, [volunteerRows]);
  const fillRatePct = volunteerTotals.positions > 0
    ? Math.round((volunteerTotals.filled / volunteerTotals.positions) * 100)
    : 0;

  // Sync health derivations
  const syncHealthSummary = useMemo(() => {
    const sources = integrationHealth || [];
    const failingNow = sources.filter((s) => {
      if (!s.last_failure_at) return false;
      if (!s.last_success_at) return true;
      return new Date(s.last_failure_at) > new Date(s.last_success_at);
    }).length;
    const totalRuns = sources.reduce((sum, s) => sum + (Number(s.total_count_30d) || 0), 0);
    const totalFailures = sources.reduce((sum, s) =>
      sum + (Number(s.failure_count_30d) || 0) + (Number(s.partial_count_30d) || 0), 0);
    return { failingNow, totalRuns, totalFailures };
  }, [integrationHealth]);

  // ── Render guards ───────────────────────────────────────────────
  if (!isStaff) {
    return (
      <div className="min-h-screen pt-20 p-6 flex items-center justify-center">
        <Card className="bg-gradient-to-br from-white/[0.04] to-transparent border-white/[0.08] p-8 max-w-md text-center">
          <BarChart3 className="w-12 h-12 text-[#727CFF] mx-auto mb-3" />
          <h2 className="text-white text-lg font-semibold">Analytics is staff-only</h2>
          <p className="text-white/50 text-sm mt-2">Ask an admin to grant you manager access.</p>
        </Card>
      </div>
    );
  }

  const loading = l1 || l2 || l3;

  return (
    <div className="min-h-screen pt-20 p-4 md:p-6 bg-[#0A0A0F]">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-3">
            <div>
              <p className="text-[#727CFF]/60 text-xs font-medium tracking-[0.15em] uppercase mb-1">Analytics</p>
              <h1 className="text-3xl md:text-4xl font-bold text-white tracking-tight flex items-center gap-2">
                <Sparkles className="w-7 h-7 text-[#727CFF]" />
                Insights
              </h1>
              <p className="text-white/50 text-sm mt-1">
                Live attendance history, member patterns, event performance.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={!history.length}
                onClick={() => downloadCsv(`d216-attendance-${range}-${format(new Date(), "yyyyMMdd")}.csv`, history)}
                className="border-white/[0.08] text-white/80 hover:text-white h-8"
              >
                <Download className="w-3 h-3 mr-1" /> Export CSV
              </Button>
              <div className="flex gap-1 p-1 bg-white/[0.04] border border-white/[0.08] rounded-lg">
                {RANGES.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setRange(r.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                      range === r.id
                        ? "bg-[#3210FC] text-white shadow-[0_0_20px_-4px_rgba(50,16,252,0.6)]"
                        : "text-white/60 hover:text-white"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </motion.div>

        {/* Quick-jump nav — every section is one tap away */}
        <div className="flex flex-wrap gap-2 mb-6 pb-4 border-b border-white/[0.06]">
          {[
            { id: "section-overview",     label: "Overview",     icon: BarChart3 },
            { id: "section-events",       label: "Events",       icon: Calendar },
            { id: "section-guests-comps", label: "Guests & Comps", icon: Gift },
            { id: "section-sync-health",  label: "Sync Health",  icon: Plug },
            { id: "section-membership",   label: "Membership",   icon: Crown },
            { id: "section-volunteers",   label: "Volunteers",   icon: HeartHandshake },
            { id: "section-rewards",      label: "Loyalty & Rewards", icon: Sparkles },
            { id: "section-insights",     label: "Insights",     icon: AlertTriangle },
          ].map(({ id, label, icon: Ico }) => (
            <button
              key={id}
              type="button"
              onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-white/70 text-xs font-medium hover:bg-[#3210FC]/15 hover:border-[#3210FC]/40 hover:text-white transition-colors"
            >
              <Ico className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="text-center py-20 text-[#727CFF]/60 text-sm">Loading analytics…</div>
        ) : (
          <>
            {/* Overview — stat cards */}
            <div id="section-overview" className="flex items-center gap-2 mb-3">
              <BarChart3 className="w-4 h-4 text-[#727CFF]" />
              <h2 className="text-white font-semibold text-sm uppercase tracking-wider">Overview</h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
              <StatCard
                icon={CheckCircle2}
                label="Check-ins"
                value={totals.checkIns}
                accent="bg-emerald-500/15 text-emerald-400"
                delta={periodDelta}
                to={createPageUrl("EventCheckInAdmin")}
              />
              <StatCard
                icon={Users}
                label="Unique Attendees"
                value={totals.uniqueAttendees}
                accent="bg-[#3210FC]/15 text-[#727CFF]"
                to={createPageUrl("StaffPeople")}
              />
              <StatCard
                icon={Calendar}
                label="Events"
                value={totals.events}
                accent="bg-cyan-500/15 text-cyan-400"
                to={createPageUrl("StaffEvents")}
              />
              <StatCard
                icon={Gift}
                label="Guests"
                value={totals.guests}
                accent="bg-purple-500/15 text-purple-400"
                onClick={() => document.getElementById("section-guests-comps")?.scrollIntoView({ behavior: "smooth" })}
              />
              <StatCard
                icon={Ticket}
                label="Comps"
                value={totals.comps}
                accent="bg-amber-500/15 text-amber-400"
                onClick={() => document.getElementById("section-guests-comps")?.scrollIntoView({ behavior: "smooth" })}
              />
              <StatCard
                icon={Crown}
                label="VIPs"
                value={totals.vips}
                accent="bg-rose-500/15 text-rose-400"
                to={createPageUrl("StaffPeople")}
              />
            </div>

            {/* Daily trend area chart */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
              <div className="lg:col-span-2">
                <ChartCard
                  title="Check-in trend"
                  subtitle={cutoff ? `Daily attendance · last ${RANGES.find(r => r.id === range)?.label}` : "Monthly attendance · all-time"}
                >
                  <ResponsiveContainer width="100%" height={260}>
                    <AreaChart data={dailyTrend}>
                      <defs>
                        <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={CHART_COLORS.primary} stopOpacity={0.5} />
                          <stop offset="100%" stopColor={CHART_COLORS.primary} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="label" stroke="rgba(255,255,255,0.4)" fontSize={11} />
                      <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} />
                      <Tooltip {...tooltipStyle} />
                      <Area
                        type="monotone"
                        dataKey="count"
                        stroke={CHART_COLORS.primarySoft}
                        strokeWidth={2}
                        fill="url(#trendGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </ChartCard>
              </div>

              {/* Tier pie */}
              <ChartCard title="Tier mix" subtitle="Who's showing up">
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie
                      data={tierData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={85}
                      paddingAngle={2}
                    >
                      {tierData.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip {...tooltipStyle} />
                    <Legend
                      verticalAlign="bottom"
                      height={36}
                      wrapperStyle={{ color: "rgba(255,255,255,0.6)", fontSize: "11px" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>

            {/* Hour of day + method */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
              <div className="lg:col-span-2">
                <ChartCard title="Hour of day" subtitle="When attendees check in">
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={hourPattern}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="label" stroke="rgba(255,255,255,0.4)" fontSize={10} />
                      <YAxis stroke="rgba(255,255,255,0.4)" fontSize={10} />
                      <Tooltip {...tooltipStyle} />
                      <Bar dataKey="count" fill={CHART_COLORS.cyan} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>
              </div>
              <ChartCard title="Check-in method" subtitle="Manual vs QR vs kiosk">
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie
                      data={methodData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={80}
                    >
                      {methodData.map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip {...tooltipStyle} />
                    <Legend
                      verticalAlign="bottom"
                      height={36}
                      wrapperStyle={{ color: "rgba(255,255,255,0.6)", fontSize: "11px" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>

            {/* Top events */}
            <div id="section-events" className="flex items-center gap-2 mt-12 mb-3">
              <Calendar className="w-4 h-4 text-cyan-400" />
              <h2 className="text-white font-semibold text-sm uppercase tracking-wider">Events</h2>
              <Link to={createPageUrl("StaffEvents")} className="ml-auto text-xs text-[#727CFF] hover:underline">
                Open Events →
              </Link>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
              <ChartCard
                title="Top events"
                subtitle="By total attendance"
              >
                {topEvents.length === 0 ? (
                  <div className="text-center text-white/40 text-sm py-12">No events with attendance yet.</div>
                ) : (
                  <ResponsiveContainer width="100%" height={Math.max(220, topEvents.length * 36)}>
                    <BarChart data={topEvents} layout="vertical" margin={{ left: 8, right: 24 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                      <XAxis type="number" stroke="rgba(255,255,255,0.4)" fontSize={10} />
                      <YAxis
                        type="category"
                        dataKey="title"
                        stroke="rgba(255,255,255,0.5)"
                        fontSize={10}
                        width={140}
                        tickFormatter={(v) => (v?.length > 22 ? v.slice(0, 22) + "…" : v)}
                      />
                      <Tooltip {...tooltipStyle} />
                      <Bar dataKey="member_count" stackId="a" fill={CHART_COLORS.primary} name="Members" radius={[0, 0, 0, 0]} />
                      <Bar dataKey="guest_count" stackId="a" fill={CHART_COLORS.purple} name="Guests" />
                      <Bar dataKey="comp_count" stackId="a" fill={CHART_COLORS.amber} name="Comps" radius={[0, 4, 4, 0]} />
                      <Legend wrapperStyle={{ color: "rgba(255,255,255,0.6)", fontSize: "11px" }} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </ChartCard>

              <ChartCard
                title="Most engaged members"
                subtitle="Lifetime check-ins"
              >
                {topMembers.length === 0 ? (
                  <div className="text-center text-white/40 text-sm py-12">No engagement data yet.</div>
                ) : (
                  <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                    {topMembers.map((m, i) => (
                      <div
                        key={m.member_id}
                        className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/[0.03] transition-colors"
                      >
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold ${
                          i === 0 ? "bg-amber-500/20 text-amber-400" :
                          i === 1 ? "bg-slate-400/20 text-slate-300" :
                          i === 2 ? "bg-orange-500/20 text-orange-400" :
                          "bg-white/[0.05] text-white/50"
                        }`}>
                          {i + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-white text-sm font-medium truncate">{m.display_name}</div>
                          <div className="flex items-center gap-2 text-[10px] text-white/40 mt-0.5">
                            {m.membership_tier && (
                              <Badge className="bg-white/5 text-white/60 border-0 text-[9px] px-1.5 py-0">
                                {TIER_LABELS[m.membership_tier] || m.membership_tier}
                              </Badge>
                            )}
                            {m.last_check_in && (
                              <span>last {format(new Date(m.last_check_in), "MMM d")}</span>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-white font-bold text-sm">{m.lifetime_check_ins}</div>
                          <div className="text-[9px] text-white/40 uppercase tracking-wider">lifetime</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ChartCard>
            </div>

            {/* Cohort retention */}
            <ChartCard
              title="Cohort retention"
              subtitle="By signup month · % active in last 30 / 90 days"
            >
              {cohortData.length === 0 ? (
                <div className="text-center text-white/40 text-sm py-12">Not enough data yet.</div>
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <ComposedChart data={cohortData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="label" stroke="rgba(255,255,255,0.5)" fontSize={10} />
                    <YAxis yAxisId="pct" orientation="left" stroke="rgba(255,255,255,0.5)" fontSize={10} domain={[0, 100]} unit="%" />
                    <YAxis yAxisId="count" orientation="right" stroke="rgba(255,255,255,0.3)" fontSize={10} />
                    <Tooltip {...tooltipStyle} />
                    <Legend wrapperStyle={{ color: "rgba(255,255,255,0.6)", fontSize: "11px" }} />
                    <Bar yAxisId="count" dataKey="total" fill={CHART_COLORS.slate} name="Cohort size" radius={[4, 4, 0, 0]} />
                    <Line yAxisId="pct" type="monotone" dataKey="retention30" stroke={CHART_COLORS.emerald} name="Active 30d %" strokeWidth={2} dot={{ r: 3 }} />
                    <Line yAxisId="pct" type="monotone" dataKey="retention90" stroke={CHART_COLORS.primarySoft} name="Active 90d %" strokeWidth={2} dot={{ r: 3 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            {/* Event history table */}
            <ChartCard
              title="Event history"
              subtitle="Every event with attendance counts"
            >
              {eventSummary.length === 0 ? (
                <div className="text-center text-white/40 text-sm py-12">No event history in this range.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-white/40 text-xs uppercase tracking-wider border-b border-white/[0.06]">
                        <th className="py-2 px-2 font-medium">Event</th>
                        <th className="py-2 px-2 font-medium">Date</th>
                        <th className="py-2 px-2 font-medium text-right">Members</th>
                        <th className="py-2 px-2 font-medium text-right">Guests</th>
                        <th className="py-2 px-2 font-medium text-right">Comps</th>
                        <th className="py-2 px-2 font-medium text-right">Total</th>
                        <th className="py-2 px-2 font-medium text-right">Capacity</th>
                      </tr>
                    </thead>
                    <tbody>
                      {eventSummary.slice(0, 50).map((e) => {
                        const cap = e.max_attendees || 0;
                        const fill = cap > 0 ? Math.min(100, (e.total_checked_in / cap) * 100) : 0;
                        return (
                          <tr key={e.event_id} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                            <td className="py-2 px-2 text-white">{e.title}</td>
                            <td className="py-2 px-2 text-white/60 text-xs whitespace-nowrap">
                              {e.date ? format(new Date(e.date), "MMM d, yyyy") : "—"}
                            </td>
                            <td className="py-2 px-2 text-right text-white">{e.member_count || 0}</td>
                            <td className="py-2 px-2 text-right text-purple-300">{e.guest_count || 0}</td>
                            <td className="py-2 px-2 text-right text-amber-300">{e.comp_count || 0}</td>
                            <td className="py-2 px-2 text-right text-white font-semibold">{e.total_checked_in || 0}</td>
                            <td className="py-2 px-2 text-right">
                              {cap > 0 ? (
                                <div className="flex items-center gap-2 justify-end">
                                  <div className="w-16 h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${fill >= 90 ? 'bg-rose-500' : fill >= 60 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                      style={{ width: `${fill}%` }}
                                    />
                                  </div>
                                  <span className="text-white/60 text-xs">{Math.round(fill)}%</span>
                                </div>
                              ) : (
                                <span className="text-white/30 text-xs">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </ChartCard>

            {/* ─────────────────────────────────────────────────────────────────── */}
            {/* SYNC HEALTH                                                          */}
            {/* ─────────────────────────────────────────────────────────────────── */}
            <div id="section-sync-health" className="mt-8 mb-3 flex items-center gap-2">
              <Plug className="w-4 h-4 text-[#727CFF]" />
              <h2 className="text-white font-semibold text-sm uppercase tracking-wider">Sync Health</h2>
              <Badge className="bg-emerald-500/15 text-emerald-300 border-0 text-[10px] ml-1">live</Badge>
              <Link to={createPageUrl("StaffSync")} className="ml-auto text-xs text-[#727CFF] hover:underline">
                Open Sync Settings →
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
              <StatCard
                icon={syncHealthSummary.failingNow > 0 ? AlertTriangle : Activity}
                label="Sources failing"
                value={syncHealthSummary.failingNow}
                accent={syncHealthSummary.failingNow > 0 ? "bg-rose-500/15 text-rose-400" : "bg-emerald-500/15 text-emerald-400"}
                sublabel={syncHealthSummary.failingNow > 0 ? "needs attention" : "all green"}
                onClick={() => document.getElementById("integration-health-table")?.scrollIntoView({ behavior: "smooth" })}
              />
              <StatCard
                icon={RefreshCw}
                label="Sync runs (30d)"
                value={syncHealthSummary.totalRuns}
                accent="bg-cyan-500/15 text-cyan-400"
                to={createPageUrl("StaffSync")}
              />
              <StatCard
                icon={AlertTriangle}
                label="Failures (30d)"
                value={syncHealthSummary.totalFailures}
                accent={syncHealthSummary.totalFailures > 0 ? "bg-amber-500/15 text-amber-400" : "bg-white/5 text-white/40"}
                onClick={() => document.getElementById("recent-syncs")?.scrollIntoView({ behavior: "smooth" })}
              />
              <StatCard
                icon={Plug}
                label="Sources tracked"
                value={integrationHealth.length}
                accent="bg-[#3210FC]/15 text-[#727CFF]"
                to={createPageUrl("IntegrationDashboard")}
              />
            </div>

            <ChartCard
              title="Integration health"
              subtitle="Last success / last failure per source · click a row for sync settings"
            >
              <div id="integration-health-table" className="overflow-x-auto">
                {integrationHealth.length === 0 ? (
                  <div className="text-center text-white/40 text-sm py-8">No syncs logged yet — try a manual sync from <Link to={createPageUrl("StaffSync")} className="text-[#727CFF] hover:underline">Sync Settings</Link>.</div>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-white/40 text-xs uppercase tracking-wider border-b border-white/[0.06]">
                        <th className="py-2 px-2">Source</th>
                        <th className="py-2 px-2">Last success</th>
                        <th className="py-2 px-2">Last failure</th>
                        <th className="py-2 px-2 text-right">Success / Total (30d)</th>
                        <th className="py-2 px-2">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {integrationHealth.map((s) => {
                        const ok = !s.last_failure_at || (s.last_success_at && new Date(s.last_success_at) >= new Date(s.last_failure_at));
                        return (
                          <tr key={s.source} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                            <td className="py-2 px-2 text-white font-medium capitalize">{s.source}</td>
                            <td className="py-2 px-2 text-emerald-300/80 text-xs whitespace-nowrap">
                              {s.last_success_at ? format(new Date(s.last_success_at), "MMM d, HH:mm") : "—"}
                              {s.last_success_ms && <span className="text-white/40 ml-1">({s.last_success_ms}ms)</span>}
                            </td>
                            <td className="py-2 px-2 text-rose-300/80 text-xs whitespace-nowrap" title={s.last_failure_error || ""}>
                              {s.last_failure_at ? format(new Date(s.last_failure_at), "MMM d, HH:mm") : "—"}
                            </td>
                            <td className="py-2 px-2 text-right text-white/70 text-xs">
                              {s.success_count_30d || 0} / {s.total_count_30d || 0}
                            </td>
                            <td className="py-2 px-2">
                              <Badge className={`border-0 text-[10px] ${ok ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"}`}>
                                {ok ? "Healthy" : "Failing"}
                              </Badge>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </ChartCard>

            <div id="recent-syncs" className="mt-4">
              <ChartCard
                title="Recent sync runs"
                subtitle="Last 20 runs across all sources"
              >
                {recentSyncs.length === 0 ? (
                  <div className="text-center text-white/40 text-sm py-8">No runs logged yet.</div>
                ) : (
                  <div className="space-y-1.5 max-h-72 overflow-y-auto">
                    {recentSyncs.map((s) => (
                      <div key={s.id} className="flex items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-white/[0.03] text-xs">
                        <Badge className={`border-0 text-[10px] w-16 justify-center ${
                          s.status === "success" ? "bg-emerald-500/15 text-emerald-300"
                            : s.status === "partial" ? "bg-amber-500/15 text-amber-300"
                            : s.status === "failure" ? "bg-rose-500/15 text-rose-300"
                            : "bg-white/5 text-white/50"
                        }`}>{s.status}</Badge>
                        <span className="text-white font-medium capitalize w-24">{s.source}</span>
                        <span className="text-white/40 w-16">{s.trigger}</span>
                        <span className="text-white/50 w-32 whitespace-nowrap">{format(new Date(s.started_at), "MMM d, HH:mm:ss")}</span>
                        <span className="text-white/40 w-16">{s.duration_ms ? `${s.duration_ms}ms` : "—"}</span>
                        <span className="text-white/60 truncate flex-1" title={s.error || ""}>
                          {s.error || (s.records_seen != null ? `${s.records_seen} seen · ${s.records_updated || 0} updated · ${s.records_created || 0} created` : "")}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </ChartCard>
            </div>

            {/* ─────────────────────────────────────────────────────────────────── */}
            {/* COMPS & GUESTS                                                       */}
            {/* ─────────────────────────────────────────────────────────────────── */}
            <div id="section-guests-comps" className="mt-12 mb-3 pt-6 border-t border-white/[0.06] flex items-center gap-2">
              <Gift className="w-4 h-4 text-purple-400" />
              <h2 className="text-white font-semibold text-sm uppercase tracking-wider">Comps & Guest Passes</h2>
              <Link to={createPageUrl("StaffPeople")} className="ml-auto text-xs text-[#727CFF] hover:underline">
                Open Members →
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
              <StatCard icon={Gift} label="Guests (range)" value={guestsRows.length} accent="bg-purple-500/15 text-purple-400" to={createPageUrl("StaffPeople")} />
              <StatCard icon={Ticket} label="Comps (range)" value={compsRows.length} accent="bg-amber-500/15 text-amber-400" to={createPageUrl("StaffPeople")} />
              <StatCard icon={CheckCircle2} label="Comps checked-in" value={compsRows.filter(c => c.status === "checked_in").length} accent="bg-emerald-500/15 text-emerald-400" to={createPageUrl("EventCheckInAdmin")} />
              <StatCard icon={Crown} label="Admin standalone comps" value={compsRows.filter(c => c.sponsor_label === "admin (no sponsor)").length} accent="bg-rose-500/15 text-rose-400" to={createPageUrl("Admin")} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
              <ChartCard title="Guests by sponsor tier" subtitle="Who's bringing the most guests">
                {guestsByTier.length === 0 ? (
                  <div className="text-center text-white/40 text-sm py-12">No guest passes in range.</div>
                ) : (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={guestsByTier}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="name" stroke="rgba(255,255,255,0.5)" fontSize={11} />
                      <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} />
                      <Tooltip {...tooltipStyle} />
                      <Bar dataKey="value" fill={CHART_COLORS.purple} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </ChartCard>

              <ChartCard title="Comps by reason" subtitle="What we're comping">
                {compsByReason.length === 0 ? (
                  <div className="text-center text-white/40 text-sm py-12">No comps in range.</div>
                ) : (
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie data={compsByReason} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={45} outerRadius={80}>
                        {compsByReason.map((_, i) => (<Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />))}
                      </Pie>
                      <Tooltip {...tooltipStyle} />
                      <Legend verticalAlign="bottom" height={36} wrapperStyle={{ color: "rgba(255,255,255,0.6)", fontSize: "11px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </ChartCard>
            </div>

            <ChartCard title="Top comp approvers" subtitle="Staff issuing the most comps">
              {compsTopApprovers.length === 0 ? (
                <div className="text-center text-white/40 text-sm py-8">No comp approvers in range.</div>
              ) : (
                <div className="space-y-1.5">
                  {compsTopApprovers.map((a, i) => (
                    <div key={a.email} className="flex items-center gap-3 px-2 py-1.5 rounded hover:bg-white/[0.03]">
                      <div className="w-7 h-7 rounded-full bg-amber-500/15 text-amber-300 flex items-center justify-center text-[11px] font-bold">{i + 1}</div>
                      <span className="text-white text-sm truncate flex-1">{a.email}</span>
                      <span className="text-white/60 text-sm font-bold">{a.count}</span>
                      <span className="text-[10px] text-white/40 uppercase">comps</span>
                    </div>
                  ))}
                </div>
              )}
            </ChartCard>

            {/* ─────────────────────────────────────────────────────────────────── */}
            {/* MEMBERSHIP & REVENUE                                                 */}
            {/* ─────────────────────────────────────────────────────────────────── */}
            <div id="section-membership" className="mt-12 mb-3 pt-6 border-t border-white/[0.06] flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-400" />
              <h2 className="text-white font-semibold text-sm uppercase tracking-wider">Membership & Revenue</h2>
              <Link to={createPageUrl("StaffPeople")} className="ml-auto text-xs text-[#727CFF] hover:underline">
                Open Members →
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
              <StatCard icon={Users} label="Active members" value={totalActiveMembers} accent="bg-[#3210FC]/15 text-[#727CFF]" to={createPageUrl("StaffPeople")} />
              <StatCard icon={CheckCircle2} label="Active subscribers" value={totalActiveSubscribers} accent="bg-emerald-500/15 text-emerald-400" to={createPageUrl("StaffPeople")} />
              <StatCard
                icon={DollarSign}
                label="MRR (estimated)"
                value={Math.round(monthlyRecurring)}
                sublabel="monthly recurring"
                accent="bg-amber-500/15 text-amber-400"
                to={createPageUrl("Admin")}
              />
              <StatCard icon={TrendingUp} label="ARR (estimated)" value={Math.round(monthlyRecurring * 12)} accent="bg-cyan-500/15 text-cyan-400" to={createPageUrl("Admin")} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-5">
              <ChartCard title="Members by tier" subtitle="Active membership distribution">
                {membershipRows.length === 0 ? (
                  <div className="text-center text-white/40 text-sm py-12">No membership data.</div>
                ) : (
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={membershipRows.map(r => ({ tier: TIER_LABELS[r.tier] || r.tier, members: Number(r.member_count) || 0, subs: Number(r.active_subscribers) || 0 }))}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="tier" stroke="rgba(255,255,255,0.5)" fontSize={11} />
                      <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} />
                      <Tooltip {...tooltipStyle} />
                      <Legend wrapperStyle={{ color: "rgba(255,255,255,0.6)", fontSize: "11px" }} />
                      <Bar dataKey="members" fill={CHART_COLORS.primary} name="Members" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="subs" fill={CHART_COLORS.emerald} name="Active subs" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </ChartCard>

              <ChartCard title="MRR by tier" subtitle="Monthly recurring revenue, normalised">
                {tierRevenue.length === 0 ? (
                  <div className="text-center text-white/40 text-sm py-12">No active subscriptions.</div>
                ) : (
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={tierRevenue}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="tier" stroke="rgba(255,255,255,0.5)" fontSize={11} />
                      <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} tickFormatter={(v) => `$${v}`} />
                      <Tooltip {...tooltipStyle} formatter={(v) => `$${Number(v).toFixed(2)}`} />
                      <Bar dataKey="mrr" fill={CHART_COLORS.amber} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </ChartCard>
            </div>

            {/* ─────────────────────────────────────────────────────────────────── */}
            {/* CIRCLE.SO COMMUNITY                                                  */}
            {/* ─────────────────────────────────────────────────────────────────── */}
            <div id="section-circle" className="mt-12 mb-3 pt-6 border-t border-white/[0.06] flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-cyan-400" />
              <h2 className="text-white font-semibold text-sm uppercase tracking-wider">Circle.so Community</h2>
              <Link to={createPageUrl("IntegrationDashboard")} className="ml-auto text-xs text-[#727CFF] hover:underline">
                Open Integrations →
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
              <StatCard
                icon={Users}
                label="Synced members"
                value={circleStats.synced}
                sublabel={circleStats.total ? `${Math.round((circleStats.synced / circleStats.total) * 100)}% of D216 members` : undefined}
                accent="bg-cyan-500/15 text-cyan-400"
                to={createPageUrl("StaffPeople")}
              />
              <StatCard
                icon={Sparkles}
                label="Members tagged"
                value={circleStats.withInterests}
                sublabel={`${circleStats.topInterests.reduce((s, t) => s + t.count, 0)} interest tags`}
                accent="bg-[#3210FC]/15 text-[#727CFF]"
                to={createPageUrl("StaffPeople")}
              />
              <StatCard
                icon={MessageCircle}
                label="Spaces"
                value={circleSpaceTotals.spaces}
                sublabel={`${circleSpaceTotals.privateSpaces} private`}
                accent="bg-emerald-500/15 text-emerald-400"
                to={createPageUrl("IntegrationDashboard")}
              />
              <StatCard
                icon={Activity}
                label="Posts (all spaces)"
                value={circleSpaceTotals.totalPosts}
                sublabel={`${circleSpaceTotals.totalMembers} space-memberships`}
                accent="bg-amber-500/15 text-amber-400"
                to={createPageUrl("IntegrationDashboard")}
              />
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
              <StatCard icon={Activity} label="Active 7d" value={circleStats.active7} sublabel={`${circleStats.active30} in 30d`} accent="bg-emerald-500/15 text-emerald-400" to={createPageUrl("CircleHub")} />
              <StatCard icon={Sparkles} label="Total points" value={circleStats.totalPoints} sublabel="Gamification" accent="bg-amber-500/15 text-amber-400" to={createPageUrl("CircleHub")} />
              <StatCard icon={MessageCircle} label="Member posts" value={circleStats.totalPosts} sublabel={`${circleStats.totalComments} comments`} accent="bg-cyan-500/15 text-cyan-400" to={createPageUrl("CircleHub")} />
              <StatCard icon={Users} label="Locations" value={circleStats.topLocations.length} sublabel={circleStats.topLocations[0]?.name || "—"} accent="bg-[#3210FC]/15 text-[#727CFF]" to={createPageUrl("CircleHub")} />
            </div>

            <div className="grid lg:grid-cols-2 gap-4 mb-5">
              <ChartCard title="Top by gamification points" subtitle="Highest-earning Circle members">
                {circleStats.topByPoints.length === 0 ? (
                  <p className="text-white/40 text-sm">No gamification data yet.</p>
                ) : (
                  <div className="space-y-1">
                    {circleStats.topByPoints.map((p, i) => (
                      <Link key={p.id} to={createPageUrl(`MemberProfile?id=${p.id}`)} className="flex items-center gap-3 px-2 py-1.5 rounded hover:bg-white/[0.04]">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${i < 3 ? "bg-amber-500/20 text-amber-300" : "bg-white/[0.06] text-white/60"}`}>{i + 1}</div>
                        {p.avatar ? <img src={p.avatar} alt="" className="w-6 h-6 rounded-full object-cover" /> : <div className="w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-300 flex items-center justify-center text-[10px] font-bold">{(p.name || "?").charAt(0).toUpperCase()}</div>}
                        <span className="text-white text-sm truncate flex-1">{p.name}</span>
                        <span className="text-white/40 text-[11px]">L{p.level}</span>
                        <span className="text-amber-300 text-sm font-bold w-12 text-right">{p.points}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </ChartCard>

              <ChartCard title="Top contributors (Circle posts)" subtitle="Members posting most in the community">
                {circleStats.topByPosts.length === 0 ? (
                  <p className="text-white/40 text-sm">No posts yet.</p>
                ) : (
                  <div className="space-y-1">
                    {circleStats.topByPosts.map((p, i) => (
                      <Link key={p.id} to={createPageUrl(`MemberProfile?id=${p.id}`)} className="flex items-center gap-3 px-2 py-1.5 rounded hover:bg-white/[0.04]">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${i < 3 ? "bg-cyan-500/20 text-cyan-300" : "bg-white/[0.06] text-white/60"}`}>{i + 1}</div>
                        {p.avatar ? <img src={p.avatar} alt="" className="w-6 h-6 rounded-full object-cover" /> : <div className="w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-300 flex items-center justify-center text-[10px] font-bold">{(p.name || "?").charAt(0).toUpperCase()}</div>}
                        <span className="text-white text-sm truncate flex-1">{p.name}</span>
                        <span className="text-white/50 text-[11px]">💬 {p.comments}</span>
                        <span className="text-cyan-300 text-sm font-bold w-10 text-right">{p.posts}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </ChartCard>
            </div>

            <div className="grid lg:grid-cols-2 gap-4 mb-5">
              <ChartCard title="Top member interests" subtitle="Most common Circle tags across the community">
                {circleStats.topInterests.length === 0 ? (
                  <p className="text-white/40 text-sm">No interests synced yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {circleStats.topInterests.map((tag, i) => {
                      const max = circleStats.topInterests[0]?.count || 1;
                      const pct = Math.max(4, Math.round((tag.count / max) * 100));
                      return (
                        <div key={tag.name} className="flex items-center gap-3 px-2 py-1.5 rounded hover:bg-white/[0.03]">
                          <div className="w-7 h-7 rounded-full bg-cyan-500/15 text-cyan-300 flex items-center justify-center text-[11px] font-bold">{i + 1}</div>
                          <span className="text-white text-sm truncate flex-1">{tag.name}</span>
                          <div className="w-24 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                            <div className="h-full bg-cyan-400/70" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-white/60 text-sm font-bold w-8 text-right">{tag.count}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </ChartCard>

              <ChartCard title="Active spaces" subtitle="Sorted by post count">
                {circleSpacesRows.length === 0 ? (
                  <p className="text-white/40 text-sm">No spaces synced yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {[...circleSpacesRows]
                      .sort((a, b) => (Number(b.post_count) || 0) - (Number(a.post_count) || 0))
                      .slice(0, 8)
                      .map((s) => (
                        <div key={s.name} className="flex items-center gap-3 px-2 py-1.5 rounded hover:bg-white/[0.03]">
                          <span className="text-white text-sm truncate flex-1">{s.name}</span>
                          {s.is_private && <span className="text-[9px] uppercase tracking-wide bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded">private</span>}
                          <span className="text-white/40 text-xs">{Number(s.member_count) || 0} members</span>
                          <span className="text-cyan-300 text-sm font-bold w-8 text-right">{Number(s.post_count) || 0}</span>
                        </div>
                      ))}
                  </div>
                )}
              </ChartCard>
            </div>

            {/* ─────────────────────────────────────────────────────────────────── */}
            {/* VOLUNTEERS                                                           */}
            {/* ─────────────────────────────────────────────────────────────────── */}
            <div id="section-volunteers" className="mt-12 mb-3 pt-6 border-t border-white/[0.06] flex items-center gap-2">
              <HeartHandshake className="w-4 h-4 text-emerald-400" />
              <h2 className="text-white font-semibold text-sm uppercase tracking-wider">Volunteers</h2>
              <Link to={createPageUrl("VolunteerHub")} className="ml-auto text-xs text-[#727CFF] hover:underline">
                Open Volunteer Hub →
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-5">
              <StatCard icon={Activity} label="Shifts (range)" value={volunteerTotals.shifts} accent="bg-cyan-500/15 text-cyan-400" to={createPageUrl("VolunteerHub")} />
              <StatCard
                icon={CheckCircle2}
                label="Fill rate"
                value={fillRatePct}
                sublabel={`${volunteerTotals.filled}/${volunteerTotals.positions} positions`}
                accent={fillRatePct >= 80 ? "bg-emerald-500/15 text-emerald-400" : fillRatePct >= 50 ? "bg-amber-500/15 text-amber-400" : "bg-rose-500/15 text-rose-400"}
                to={createPageUrl("VolunteerHub")}
              />
              <StatCard icon={CheckCircle2} label="Completed" value={volunteerTotals.completed} accent="bg-emerald-500/15 text-emerald-400" to={createPageUrl("VolunteerHub")} />
              <StatCard icon={AlertTriangle} label="No-shows" value={volunteerTotals.noShow} accent={volunteerTotals.noShow > 0 ? "bg-rose-500/15 text-rose-400" : "bg-white/5 text-white/40"} to={createPageUrl("VolunteerHub")} />
            </div>

            <ChartCard title="Volunteer fill rate per event" subtitle="Filled vs available positions">
              {volunteerRows.length === 0 ? (
                <div className="text-center text-white/40 text-sm py-8">No volunteer shifts in range.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-white/40 text-xs uppercase tracking-wider border-b border-white/[0.06]">
                        <th className="py-2 px-2">Event</th>
                        <th className="py-2 px-2">Date</th>
                        <th className="py-2 px-2 text-right">Shifts</th>
                        <th className="py-2 px-2 text-right">Filled / Avail</th>
                        <th className="py-2 px-2 text-right">Completed</th>
                        <th className="py-2 px-2 text-right">No-show</th>
                        <th className="py-2 px-2 text-right">Fill %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {volunteerRows.filter(r => Number(r.shift_count) > 0).slice(0, 30).map((r) => (
                        <tr key={r.event_id} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                          <td className="py-2 px-2 text-white truncate max-w-xs">
                            <Link to={createPageUrl(`EventDetail?id=${r.event_id}`)} className="hover:text-[#727CFF]">{r.event_title}</Link>
                          </td>
                          <td className="py-2 px-2 text-white/60 text-xs whitespace-nowrap">{r.event_date ? format(new Date(r.event_date), "MMM d, yyyy") : "—"}</td>
                          <td className="py-2 px-2 text-right text-white">{r.shift_count}</td>
                          <td className="py-2 px-2 text-right text-white">{r.positions_filled} / {r.positions_total}</td>
                          <td className="py-2 px-2 text-right text-emerald-300">{r.assignments_completed || 0}</td>
                          <td className="py-2 px-2 text-right text-rose-300">{r.assignments_no_show || 0}</td>
                          <td className="py-2 px-2 text-right">
                            <div className="flex items-center gap-2 justify-end">
                              <div className="w-12 h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                                <div className={`h-full ${Number(r.fill_rate_pct) >= 80 ? "bg-emerald-500" : Number(r.fill_rate_pct) >= 50 ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${Math.min(100, Number(r.fill_rate_pct))}%` }} />
                              </div>
                              <span className="text-white/60 text-xs">{r.fill_rate_pct}%</span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </ChartCard>

            {/* ─────────────────────────────────────────────────────────────────── */}
            {/* LOYALTY & REWARDS                                                    */}
            {/* ─────────────────────────────────────────────────────────────────── */}
            <div id="section-rewards" className="mt-12 mb-3 pt-6 border-t border-white/[0.06] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <h2 className="text-white font-semibold text-sm uppercase tracking-wider">Loyalty & Rewards</h2>
              <Badge className="bg-amber-500/15 text-amber-300 border-0 text-[10px] ml-1">new</Badge>
              <Link to={createPageUrl("StaffPeople")} className="ml-auto text-xs text-[#727CFF] hover:underline">
                Open Members →
              </Link>
            </div>

            {/* Reward tier rollup */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-5">
              {REWARD_TIERS.filter(t => t.id !== "none").map((t) => {
                const count = loyaltyLeaderboard.filter(m => m.reward_tier === t.id).length;
                return (
                  <StatCard
                    key={t.id}
                    icon={Sparkles}
                    label={`${t.label} tier`}
                    value={count}
                    sublabel={`${t.min}+ check-ins`}
                    accent={t.color}
                    onClick={() => document.getElementById("loyalty-leaderboard")?.scrollIntoView({ behavior: "smooth" })}
                  />
                );
              })}
              <StatCard
                icon={AlertTriangle}
                label="Lapsed regulars"
                value={lapsedRegulars.length}
                sublabel="5+ visits, gone 60d+"
                accent="bg-rose-500/15 text-rose-400"
                onClick={() => document.getElementById("lapsed-regulars")?.scrollIntoView({ behavior: "smooth" })}
              />
            </div>

            <ChartCard
              title="Reward tier distribution"
              subtitle="How many members fall in each loyalty bracket"
            >
              {rewardTierCounts.every((r) => r.value === 0) ? (
                <div className="text-center text-white/40 text-sm py-8">No qualifying check-ins yet.</div>
              ) : (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={rewardTierCounts}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="name" stroke="rgba(255,255,255,0.5)" fontSize={11} />
                    <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} />
                    <Tooltip {...tooltipStyle} />
                    <Bar dataKey="value" fill={CHART_COLORS.amber} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            <div id="loyalty-leaderboard" className="mt-5">
              <ChartCard
                title="Top visitors — loyalty leaderboard"
                subtitle="Ranked by lifetime check-ins · use this to pick who gets rewarded"
                action={
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!loyaltyLeaderboard.length}
                    onClick={() => downloadCsv(
                      `d216-loyalty-${format(new Date(), "yyyyMMdd")}.csv`,
                      loyaltyLeaderboard.map((m) => ({
                        rank: undefined,
                        name: m.display_name,
                        email: m.email || m.created_by,
                        membership_tier: m.membership_tier || "",
                        reward_tier: m.reward_tier_label,
                        lifetime_check_ins: m.lifetime_check_ins,
                        check_ins_30d: m.check_ins_30d,
                        check_ins_90d: m.check_ins_90d,
                        check_ins_365d: m.check_ins_365d,
                        visits_per_month: m.visits_per_month,
                        first_check_in: m.first_check_in,
                        last_check_in: m.last_check_in,
                        days_since_last: m.days_since_last,
                      }))
                    )}
                    className="border-white/[0.08] text-white/80 hover:text-white h-8"
                  >
                    <Download className="w-3 h-3 mr-1" /> Export
                  </Button>
                }
              >
                {loyaltyLeaderboard.length === 0 ? (
                  <div className="text-center text-white/40 text-sm py-8">No check-in history yet.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-white/40 text-xs uppercase tracking-wider border-b border-white/[0.06]">
                          <th className="py-2 px-2">#</th>
                          <th className="py-2 px-2">Member</th>
                          <th className="py-2 px-2">Reward Tier</th>
                          <th className="py-2 px-2">Membership</th>
                          <th className="py-2 px-2 text-right">Lifetime</th>
                          <th className="py-2 px-2 text-right">30d</th>
                          <th className="py-2 px-2 text-right">90d</th>
                          <th className="py-2 px-2 text-right">Visits / mo</th>
                          <th className="py-2 px-2 text-right">Last visit</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loyaltyLeaderboard.slice(0, 50).map((m, i) => (
                          <tr key={m.member_id} className="border-b border-white/[0.04] hover:bg-white/[0.02]">
                            <td className="py-2 px-2 text-white/50 text-xs">{i + 1}</td>
                            <td className="py-2 px-2">
                              <Link to={createPageUrl(`StaffMembers?email=${encodeURIComponent(m.email || m.created_by || "")}`)} className="text-white hover:text-[#727CFF]">
                                {m.display_name}
                              </Link>
                              <div className="text-white/40 text-[10px]">{m.email || m.created_by}</div>
                            </td>
                            <td className="py-2 px-2">
                              <Badge className={`border text-[10px] ${m.reward_tier_color}`}>{m.reward_tier_label}</Badge>
                            </td>
                            <td className="py-2 px-2 text-white/70 text-xs capitalize">{m.membership_tier || "—"}</td>
                            <td className="py-2 px-2 text-right text-white font-bold">{m.lifetime_check_ins}</td>
                            <td className="py-2 px-2 text-right text-emerald-300">{m.check_ins_30d || 0}</td>
                            <td className="py-2 px-2 text-right text-cyan-300">{m.check_ins_90d || 0}</td>
                            <td className="py-2 px-2 text-right text-white/80">{m.visits_per_month}</td>
                            <td className="py-2 px-2 text-right text-white/60 text-xs whitespace-nowrap">
                              {m.last_check_in ? format(new Date(m.last_check_in), "MMM d, yyyy") : "—"}
                              {m.days_since_last != null && (
                                <div className={`text-[10px] ${m.days_since_last > 60 ? "text-rose-300" : m.days_since_last > 30 ? "text-amber-300" : "text-white/40"}`}>
                                  {m.days_since_last}d ago
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </ChartCard>
            </div>

            <div id="lapsed-regulars" className="mt-5">
              <ChartCard
                title="Lapsed regulars — win-back list"
                subtitle="5+ lifetime visits, no check-in in 60 days. Send a 'we miss you' offer."
                action={
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!lapsedRegulars.length}
                    onClick={() => downloadCsv(
                      `d216-winback-${format(new Date(), "yyyyMMdd")}.csv`,
                      lapsedRegulars.map((m) => ({
                        name: m.display_name,
                        email: m.email || m.created_by,
                        lifetime_check_ins: m.lifetime_check_ins,
                        last_check_in: m.last_check_in,
                        days_since_last: m.days_since_last,
                        membership_tier: m.membership_tier || "",
                      }))
                    )}
                    className="border-white/[0.08] text-white/80 hover:text-white h-8"
                  >
                    <Download className="w-3 h-3 mr-1" /> Export
                  </Button>
                }
              >
                {lapsedRegulars.length === 0 ? (
                  <div className="text-center text-emerald-400/80 text-sm py-8">🎉 No lapsed regulars — everyone with 5+ visits has been seen recently.</div>
                ) : (
                  <div className="space-y-1.5">
                    {lapsedRegulars.map((m) => (
                      <div key={m.member_id} className="flex items-center gap-3 px-2 py-1.5 rounded hover:bg-white/[0.03] text-xs">
                        <Badge className={`border text-[10px] w-16 justify-center ${m.reward_tier_color}`}>{m.reward_tier_label}</Badge>
                        <Link to={createPageUrl(`StaffMembers?email=${encodeURIComponent(m.email || m.created_by || "")}`)} className="text-white font-medium flex-1 truncate hover:text-[#727CFF]">
                          {m.display_name}
                        </Link>
                        <span className="text-white/50 truncate hidden sm:inline">{m.email || m.created_by}</span>
                        <span className="text-rose-300/80 w-16 text-right">{m.days_since_last}d ago</span>
                        <span className="text-white/60 w-20 text-right">{m.lifetime_check_ins} visits</span>
                      </div>
                    ))}
                  </div>
                )}
              </ChartCard>
            </div>

            {/* ── Insights section ─────────────────────────────────────────── */}
            <div id="section-insights" className="mt-10">
              <div className="flex items-center gap-2 mb-4">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <h2 className="text-white font-semibold text-sm uppercase tracking-wider">Insights</h2>
                <span className="text-white/30 text-xs">Plain-language flags that need attention</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                {/* Lapsed members */}
                <Card
                  className={`p-4 border transition-all cursor-pointer ${
                    lapsedRegulars.length > 0
                      ? "bg-rose-500/10 border-rose-500/30 hover:border-rose-500/60"
                      : "bg-emerald-500/10 border-emerald-500/30"
                  }`}
                  onClick={() => document.getElementById("lapsed-regulars")?.scrollIntoView({ behavior: "smooth" })}
                >
                  <div className="flex items-start gap-2 mb-2">
                    <Users className={`w-4 h-4 mt-0.5 flex-shrink-0 ${lapsedRegulars.length > 0 ? "text-rose-400" : "text-emerald-400"}`} />
                    <p className="text-white/80 text-xs font-medium leading-tight">Lapsed regulars</p>
                  </div>
                  {lapsedRegulars.length > 0 ? (
                    <>
                      <p className="text-2xl font-bold text-rose-400">{lapsedRegulars.length}</p>
                      <p className="text-rose-300/70 text-xs mt-1">members haven't attended in 60+ days</p>
                      <p className="text-white/30 text-[10px] mt-2">↗ View win-back list</p>
                    </>
                  ) : (
                    <>
                      <p className="text-2xl font-bold text-emerald-400">✓</p>
                      <p className="text-emerald-300/70 text-xs mt-1">All regulars active recently</p>
                    </>
                  )}
                </Card>

                {/* Last 3 events avg */}
                <Card
                  className="p-4 bg-[#3210FC]/10 border-[#3210FC]/30 hover:border-[#3210FC]/60 transition-all cursor-pointer"
                  onClick={() => document.getElementById("section-events")?.scrollIntoView({ behavior: "smooth" })}
                >
                  <div className="flex items-start gap-2 mb-2">
                    <Calendar className="w-4 h-4 mt-0.5 flex-shrink-0 text-[#727CFF]" />
                    <p className="text-white/80 text-xs font-medium leading-tight">Last 3 events</p>
                  </div>
                  <p className="text-2xl font-bold text-[#727CFF]">{last3AvgAttendance}</p>
                  <p className="text-white/50 text-xs mt-1">avg attendance per event</p>
                  <p className="text-white/30 text-[10px] mt-2">↗ View events breakdown</p>
                </Card>

                {/* Volunteer shortage */}
                <Card
                  className={`p-4 border transition-all cursor-pointer ${
                    volunteerShortageCount > 0
                      ? "bg-amber-500/10 border-amber-500/30 hover:border-amber-500/60"
                      : "bg-emerald-500/10 border-emerald-500/30"
                  }`}
                  onClick={() => document.getElementById("section-volunteers")?.scrollIntoView({ behavior: "smooth" })}
                >
                  <div className="flex items-start gap-2 mb-2">
                    <HeartHandshake className={`w-4 h-4 mt-0.5 flex-shrink-0 ${volunteerShortageCount > 0 ? "text-amber-400" : "text-emerald-400"}`} />
                    <p className="text-white/80 text-xs font-medium leading-tight">Volunteer coverage</p>
                  </div>
                  {volunteerShortageCount > 0 ? (
                    <>
                      <p className="text-2xl font-bold text-amber-400">{volunteerShortageCount}</p>
                      <p className="text-amber-300/70 text-xs mt-1">events below 70% fill rate</p>
                      <p className="text-white/30 text-[10px] mt-2">↗ View volunteer section</p>
                    </>
                  ) : (
                    <>
                      <p className="text-2xl font-bold text-emerald-400">✓</p>
                      <p className="text-emerald-300/70 text-xs mt-1">Volunteer coverage looks good</p>
                    </>
                  )}
                </Card>

                {/* Walk-in % */}
                <Card
                  className="p-4 bg-cyan-500/10 border-cyan-500/30 hover:border-cyan-500/60 transition-all cursor-pointer"
                  onClick={() => navigate(createPageUrl("SignIns"))}
                >
                  <div className="flex items-start gap-2 mb-2">
                    <ArrowUpRight className="w-4 h-4 mt-0.5 flex-shrink-0 text-cyan-400" />
                    <p className="text-white/80 text-xs font-medium leading-tight">Walk-in traffic</p>
                  </div>
                  <p className="text-2xl font-bold text-cyan-400">
                    {signInsInsights.total > 0 ? `${signInsInsights.walkInPct}%` : "—"}
                  </p>
                  <p className="text-white/50 text-xs mt-1">
                    {signInsInsights.total > 0
                      ? `${signInsInsights.walkIns} of ${signInsInsights.total} sign-ins`
                      : "No sign-in data yet"}
                  </p>
                  <p className="text-white/30 text-[10px] mt-2">↗ View sign-ins page</p>
                </Card>
              </div>

              {/* Sign-in source breakdown (only when data exists) */}
              {signInsInsights.total > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <ChartCard title="Sign-in source breakdown" subtitle={`${signInsInsights.total} total sign-ins in selected range`}>
                    <div className="space-y-2 pt-1">
                      {signInsInsights.sourceData.map(({ name, value }) => {
                        const pct = Math.round((value / signInsInsights.total) * 100);
                        return (
                          <div key={name} className="flex items-center gap-3 text-xs">
                            <span className="text-white/60 w-24 capitalize">{name.replace("_", " ")}</span>
                            <div className="flex-1 h-2 bg-white/[0.05] rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#3210FC]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-white/40 w-8 text-right">{value}</span>
                          </div>
                        );
                      })}
                    </div>
                  </ChartCard>

                  <ChartCard title="Sign-in type breakdown" subtitle="Who's coming through the door">
                    <div className="space-y-2 pt-1">
                      {signInsInsights.typeData.map(({ name, value }) => {
                        const pct = Math.round((value / signInsInsights.total) * 100);
                        const colorMap = {
                          member: "bg-blue-500",
                          volunteer: "bg-emerald-500",
                          comp: "bg-amber-500",
                          member_guest: "bg-purple-500",
                          eventbrite: "bg-orange-500",
                          walk_in: "bg-cyan-500",
                        };
                        return (
                          <div key={name} className="flex items-center gap-3 text-xs">
                            <span className="text-white/60 w-28 capitalize">{name.replace("_", " ")}</span>
                            <div className="flex-1 h-2 bg-white/[0.05] rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${colorMap[name] || "bg-white/30"}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-white/40 w-8 text-right">{value}</span>
                          </div>
                        );
                      })}
                    </div>
                  </ChartCard>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

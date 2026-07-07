import React, { useState, useMemo } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { hasRole } from "@/lib/roles";
import {
  ArrowLeft, Search, Download, ChevronDown, ChevronRight,
  Users, Ticket, UserCheck, Gift, QrCode, BarChart3,
  CheckCircle2, TrendingUp, Calendar, Layers, LayoutList,
} from "lucide-react";
import {
  format, startOfDay, endOfDay, subDays, isToday, isThisWeek,
} from "date-fns";
import { motion, AnimatePresence } from "framer-motion";

const TYPE_CONFIG = {
  member:       { label: "Member",   color: "bg-blue-500/20 text-blue-300 border-blue-500/30" },
  member_guest: { label: "Guest",    color: "bg-purple-500/20 text-purple-300 border-purple-500/30" },
  volunteer:    { label: "Volunteer",color: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" },
  comp:         { label: "Comp",     color: "bg-amber-500/20 text-amber-300 border-amber-500/30" },
  eventbrite:   { label: "Eventbrite", color: "bg-orange-500/20 text-orange-300 border-orange-500/30" },
  walk_in:      { label: "Walk-in",  color: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30" },
};

const SOURCE_CONFIG = {
  manual:     { label: "Manual" },
  qr_scan:    { label: "QR" },
  staff:      { label: "Staff" },
  mobile_app: { label: "App" },
  eventbrite: { label: "Eventbrite" },
  humanitix:  { label: "Humanitix" },
};

function downloadCsv(filename, rows) {
  if (!rows || !rows.length) return;
  const headers = [...new Set(rows.flatMap(Object.keys))];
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

function TypeBadge({ type }) {
  const cfg = TYPE_CONFIG[type] || { label: type, color: "bg-white/10 text-white/60" };
  return <Badge className={`border text-[10px] px-1.5 py-0 ${cfg.color}`}>{cfg.label}</Badge>;
}

function SourceBadge({ source }) {
  const cfg = SOURCE_CONFIG[source] || { label: source };
  return <span className="text-white/35 text-[10px]">{cfg.label}</span>;
}

function SignInRow({ item }) {
  return (
    <div className="flex items-center gap-3 py-2 px-3 rounded-lg hover:bg-white/[0.03] group">
      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#3210FC]/40 to-[#727CFF]/40 flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0">
        {(item.name || "?").split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-white text-xs font-medium truncate">{item.name}</p>
        {item.email && <p className="text-white/40 text-[10px] truncate">{item.email}</p>}
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <TypeBadge type={item.sign_in_type} />
        <SourceBadge source={item.source} />
        <span className="text-white/30 text-[10px] whitespace-nowrap hidden sm:block">
          {format(new Date(item.checked_in_at), "h:mm a")}
        </span>
      </div>
    </div>
  );
}

function CollapsibleGroup({ group, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Card className="bg-white/[0.02] border-white/[0.07] overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/[0.03] transition-colors"
      >
        <div className="flex items-center gap-2.5">
          {open ? <ChevronDown className="w-4 h-4 text-white/40" /> : <ChevronRight className="w-4 h-4 text-white/40" />}
          <span className="text-white font-semibold text-sm truncate">{group.label}</span>
          {group.sublabel && <span className="text-white/40 text-xs">{group.sublabel}</span>}
        </div>
        <Badge className="bg-[#3210FC]/20 text-[#727CFF] border-[#3210FC]/30 text-[10px]">
          {group.items.length}
        </Badge>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="border-t border-white/[0.06] px-1 py-1">
              {group.items.map((item) => (
                <SignInRow key={item.id} item={item} />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

export default function SignIns() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [groupBy, setGroupBy] = useState("event");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const { data: signIns = [], isError } = useQuery({
    queryKey: ["sign-ins-history", dateFrom, dateTo],
    queryFn: async () => {
      let q = supabase
        .from("sign_ins")
        .select("*")
        .order("checked_in_at", { ascending: false })
        .limit(2000);
      if (dateFrom) q = q.gte("checked_in_at", startOfDay(new Date(dateFrom)).toISOString());
      if (dateTo)   q = q.lte("checked_in_at", endOfDay(new Date(dateTo)).toISOString());
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    enabled: !!user,
  });

  const { data: eventsData = [] } = useQuery({
    queryKey: ["sign-ins-events"],
    queryFn: async () => {
      const { data } = await supabase
        .from("events")
        .select("id, title, date")
        .order("date", { ascending: false })
        .limit(200);
      return data || [];
    },
    enabled: !!user,
  });

  const eventMap = useMemo(() => {
    const m = {};
    eventsData.forEach((e) => { m[e.id] = e; });
    return m;
  }, [eventsData]);

  const stats = useMemo(() => {
    const now = new Date();
    const todayStart = startOfDay(now);
    const sevenDaysAgo = subDays(now, 7);
    const tonight = signIns.filter((s) => new Date(s.checked_in_at) >= todayStart).length;
    const week = signIns.filter((s) => new Date(s.checked_in_at) >= sevenDaysAgo).length;
    const allTime = signIns.length;
    const distinctEvents = new Set(signIns.map((s) => s.event_id).filter(Boolean)).size;
    const avgPerEvent = distinctEvents > 0 ? Math.round(allTime / distinctEvents) : 0;
    return { tonight, week, allTime, avgPerEvent };
  }, [signIns]);

  const filtered = useMemo(() => {
    return signIns.filter((s) => {
      if (filterType === "tonight") {
        if (!isToday(new Date(s.checked_in_at))) return false;
      } else if (filterType === "week") {
        if (!isThisWeek(new Date(s.checked_in_at))) return false;
      } else if (filterType !== "all") {
        if (s.sign_in_type !== filterType) return false;
      }
      if (search) {
        const q = search.toLowerCase();
        if (!s.name?.toLowerCase().includes(q) && !s.email?.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [signIns, filterType, search]);

  const grouped = useMemo(() => {
    if (groupBy === "event") {
      const map = new Map();
      filtered.forEach((s) => {
        const key = s.event_id || "__no_event";
        const ev = eventMap[s.event_id];
        const existing = map.get(key) || {
          id: key,
          label: ev?.title || "No Event",
          sublabel: ev?.date ? format(new Date(ev.date), "MMM d, yyyy") : null,
          items: [],
        };
        existing.items.push(s);
        map.set(key, existing);
      });
      return [...map.values()].sort((a, b) => {
        const ad = eventMap[a.id]?.date || "";
        const bd = eventMap[b.id]?.date || "";
        return bd.localeCompare(ad);
      });
    }

    if (groupBy === "date") {
      const map = new Map();
      filtered.forEach((s) => {
        const d = new Date(s.checked_in_at);
        const key = format(d, "yyyy-MM-dd");
        const label = isToday(d) ? "Today" : format(d, "EEEE, MMM d, yyyy");
        const existing = map.get(key) || { id: key, label, sublabel: null, items: [] };
        existing.items.push(s);
        map.set(key, existing);
      });
      return [...map.values()].sort((a, b) => b.id.localeCompare(a.id));
    }

    if (groupBy === "person") {
      const map = new Map();
      filtered.forEach((s) => {
        const key = (s.email || s.name || "unknown").toLowerCase();
        const label = s.name || s.email || "Unknown";
        const existing = map.get(key) || { id: key, label, sublabel: s.email || null, items: [] };
        existing.items.push(s);
        map.set(key, existing);
      });
      return [...map.values()].sort((a, b) => b.items.length - a.items.length);
    }

    // groupBy === "source" (sign_in_type)
    const map = new Map();
    filtered.forEach((s) => {
      const key = s.sign_in_type || "unknown";
      const cfg = TYPE_CONFIG[key] || { label: key };
      const existing = map.get(key) || { id: key, label: cfg.label, sublabel: null, items: [] };
      existing.items.push(s);
      map.set(key, existing);
    });
    const order = ["member", "volunteer", "comp", "member_guest", "eventbrite", "walk_in"];
    return [...map.values()].sort((a, b) => {
      const ai = order.indexOf(a.id);
      const bi = order.indexOf(b.id);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });
  }, [filtered, groupBy, eventMap]);

  if (!user || !hasRole(user, "volunteer")) {
    return (
      <div className="min-h-screen pt-20 flex items-center justify-center">
        <Card className="bg-white/[0.04] border-white/[0.08] p-8 max-w-md text-center">
          <CheckCircle2 className="w-12 h-12 text-[#727CFF] mx-auto mb-3" />
          <h2 className="text-white text-lg font-semibold">Staff access required</h2>
        </Card>
      </div>
    );
  }

  const FILTER_CHIPS = [
    { id: "all",          label: `All (${stats.allTime})` },
    { id: "tonight",      label: `Tonight (${stats.tonight})` },
    { id: "week",         label: `This Week (${stats.week})` },
    { id: "member",       label: "Members" },
    { id: "member_guest", label: "Guests" },
    { id: "volunteer",    label: "Volunteers" },
    { id: "comp",         label: "Comps" },
    { id: "eventbrite",   label: "Eventbrite" },
    { id: "walk_in",      label: "Walk-ins" },
  ];

  return (
    <div className="min-h-screen pt-20 p-4 md:p-6">
      <div className="max-w-5xl mx-auto">

        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              onClick={() => navigate(createPageUrl("StaffDashboard"))}
              className="text-[#727CFF] hover:text-white"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Dashboard
            </Button>
            <div>
              <p className="text-[#727CFF]/60 text-xs font-medium tracking-[0.15em] uppercase">STAFF PORTAL</p>
              <h1 className="d216-heading text-2xl font-bold text-white flex items-center gap-2">
                <CheckCircle2 className="w-6 h-6 text-[#727CFF]" />
                Sign-Ins
              </h1>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={!filtered.length}
            onClick={() =>
              downloadCsv(
                `d216-sign-ins-${format(new Date(), "yyyyMMdd")}.csv`,
                filtered.map((s) => ({
                  name: s.name,
                  email: s.email || "",
                  type: s.sign_in_type,
                  source: s.source,
                  event: eventMap[s.event_id]?.title || "",
                  checked_in_at: s.checked_in_at,
                  notes: s.notes || "",
                }))
              )
            }
            className="border-white/[0.08] text-white/70 hover:text-white h-9"
          >
            <Download className="w-3.5 h-3.5 mr-1.5" />
            Export CSV
          </Button>
        </div>

        {/* Stats bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          {[
            { label: "Tonight", value: stats.tonight, icon: Calendar, color: "text-emerald-400" },
            { label: "This Week", value: stats.week, icon: TrendingUp, color: "text-[#727CFF]" },
            { label: "All Time", value: stats.allTime, icon: CheckCircle2, color: "text-white" },
            { label: "Avg / Event", value: stats.avgPerEvent, icon: BarChart3, color: "text-amber-400" },
          ].map(({ label, value, icon: Icon, color }) => (
            <Card key={label} className="bg-white/[0.03] border-white/[0.07] p-3 text-center">
              <Icon className={`w-4 h-4 mx-auto mb-1 ${color}`} />
              <p className={`text-xl font-bold ${color}`}>{value}</p>
              <p className="text-white/40 text-xs">{label}</p>
            </Card>
          ))}
        </div>

        {/* Filter chips */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          {FILTER_CHIPS.map((chip) => (
            <button
              key={chip.id}
              onClick={() => setFilterType(chip.id)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                filterType === chip.id
                  ? "bg-[#3210FC] text-white shadow-[0_0_16px_-4px_rgba(50,16,252,0.6)]"
                  : "bg-white/[0.05] border border-white/[0.08] text-white/60 hover:text-white"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Search + group toggle + date range */}
        <div className="flex flex-col sm:flex-row gap-2 mb-5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or email…"
              className="pl-9 bg-white/[0.04] border-white/[0.08] text-white placeholder:text-white/30 rounded-xl"
            />
          </div>
          <div className="flex gap-1.5 items-center">
            {[
              { id: "event",  icon: Calendar,   title: "Group by event" },
              { id: "date",   icon: Layers,      title: "Group by date" },
              { id: "source", icon: LayoutList,  title: "Group by type" },
              { id: "person", icon: Users,       title: "Group by person" },
            ].map(({ id, icon: Icon, title }) => (
              <button
                key={id}
                title={title}
                onClick={() => setGroupBy(id)}
                className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-all ${
                  groupBy === id
                    ? "bg-[#3210FC] border-[#3210FC] text-white"
                    : "bg-white/[0.04] border-white/[0.08] text-white/40 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="h-9 px-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-white text-xs [color-scheme:dark] w-36"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="h-9 px-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-white text-xs [color-scheme:dark] w-36"
            />
          </div>
        </div>

        {/* Content */}
        {isError ? (
          <Card className="bg-red-500/10 border-red-500/20 p-8 text-center">
            <p className="text-red-400 text-sm mb-2">Could not load sign-ins</p>
            <p className="text-white/30 text-xs">Run the migration at supabase/migrations/20260617100000_sign_ins.sql in your Supabase dashboard first.</p>
          </Card>
        ) : filtered.length === 0 ? (
          <Card className="bg-white/[0.02] border-white/[0.07] p-12 text-center">
            <CheckCircle2 className="w-12 h-12 text-[#727CFF]/30 mx-auto mb-4" />
            <p className="text-white/50 text-sm">No sign-ins found</p>
            <p className="text-white/30 text-xs mt-1">
              {signIns.length === 0
                ? "Sign-ins will appear here as staff check people in."
                : "Try adjusting your filters or date range."}
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            {grouped.map((group, i) => (
              <CollapsibleGroup key={group.id} group={group} defaultOpen={i < 3} />
            ))}
            {filtered.length > 0 && (
              <p className="text-white/30 text-xs text-center pt-2">
                Showing {filtered.length} sign-in{filtered.length !== 1 ? "s" : ""}
                {filterType !== "all" ? ` (${FILTER_CHIPS.find(c => c.id === filterType)?.label || filterType})` : ""}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

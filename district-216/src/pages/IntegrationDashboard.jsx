import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  RefreshCw, DollarSign, Ticket, Tag, ShoppingCart, Package,
  Users, MessageSquare, Layout as LayoutIcon, TrendingUp, ExternalLink,
  ChevronDown, ChevronUp, Search, AlertCircle, CheckCircle, Clock,
  Globe, Loader2
} from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { isAdmin } from "@/lib/roles";
import { createPageUrl } from "@/utils";
import { useNavigate } from "react-router-dom";
import { format, formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

const PLATFORMS = [
  { key: "eventbrite", label: "Eventbrite", color: "orange", icon: "🎟" },
  { key: "humanitix", label: "Humanitix", color: "cyan", icon: "🎫" },
  { key: "wordpress", label: "WordPress / WooCommerce", color: "blue", icon: "🛒" },
  { key: "circle", label: "Circle.so", color: "purple", icon: "💬" },
];

export default function IntegrationDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [expandedSection, setExpandedSection] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  if (!isAdmin(user)) {
    navigate(createPageUrl("StaffDashboard"));
    return null;
  }

  // ── Data queries ──
  const { data: revenue = [] } = useQuery({
    queryKey: ["ticket-revenue"],
    queryFn: async () => { const { data } = await supabase.from("ticket_revenue").select("*"); return data || []; },
  });
  const { data: discountCodes = [] } = useQuery({
    queryKey: ["discount-codes"],
    queryFn: async () => { const { data } = await supabase.from("discount_codes").select("*"); return data || []; },
  });
  const { data: wpOrders = [] } = useQuery({
    queryKey: ["wp-orders"],
    queryFn: async () => { const { data } = await supabase.from("wp_orders").select("*").order("order_date", { ascending: false }).limit(100); return data || []; },
  });
  const { data: wpProducts = [] } = useQuery({
    queryKey: ["wp-products"],
    queryFn: async () => { const { data } = await supabase.from("wp_products").select("*").order("name"); return data || []; },
  });
  const { data: wpCoupons = [] } = useQuery({
    queryKey: ["wp-coupons"],
    queryFn: async () => { const { data } = await supabase.from("wp_coupons").select("*"); return data || []; },
  });
  const { data: circleSpaces = [] } = useQuery({
    queryKey: ["circle-spaces"],
    queryFn: async () => { const { data } = await supabase.from("circle_spaces").select("*"); return data || []; },
  });
  const { data: circleMemberStats = { synced: 0, total: 0, lastSync: null, withInterests: 0, totalInterests: 0 } } = useQuery({
    queryKey: ["circle-member-stats"],
    queryFn: async () => {
      const { data } = await supabase.from("members").select("circle_so_id, last_sync_date, interests");
      const rows = data || [];
      const synced = rows.filter(m => m.circle_so_id);
      const lastSync = synced
        .map(m => m.last_sync_date)
        .filter(Boolean)
        .sort()
        .pop();
      const withInterests = synced.filter(m => Array.isArray(m.interests) && m.interests.length > 0).length;
      const totalInterests = synced.reduce((acc, m) => acc + (Array.isArray(m.interests) ? m.interests.length : 0), 0);
      return { synced: synced.length, total: rows.length, lastSync, withInterests, totalInterests };
    },
  });
  const { data: circlePosts = [] } = useQuery({
    queryKey: ["circle-posts"],
    queryFn: async () => { const { data } = await supabase.from("circle_posts").select("*").order("published_at", { ascending: false }).limit(50); return data || []; },
  });
  const { data: events = [] } = useQuery({
    queryKey: ["all-events-int"],
    queryFn: async () => { const { data } = await supabase.from("events").select("id, title, date, eventbrite_id, humanitix_id").order("date", { ascending: false }); return data || []; },
  });
  const { data: rsvps = [] } = useQuery({
    queryKey: ["all-rsvps-int"],
    queryFn: async () => { const { data } = await supabase.from("rsvps").select("user_email, user_name, source, event_id, status, created_date").order("created_date", { ascending: false }); return data || []; },
  });

  // ── Sync mutations ──
  const syncMutation = useMutation({
    mutationFn: async (fnName) => {
      const { data, error } = await supabase.functions.invoke(fnName);
      if (error) throw error;
      return data;
    },
    onSuccess: (data, fnName) => {
      toast.success(data?.message || `${fnName} sync complete`);
      queryClient.invalidateQueries();
    },
    onError: (err, fnName) => toast.error(`${fnName} failed: ${err.message}`),
  });

  const syncEventFn = useMutation({
    mutationFn: async ({ fnName, eventId }) => {
      const { data, error } = await supabase.functions.invoke(fnName, { body: { event_id: eventId } });
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || "Event sync complete");
      queryClient.invalidateQueries();
    },
    onError: (err) => toast.error(`Sync failed: ${err.message}`),
  });

  const isSyncing = syncMutation.isPending || syncEventFn.isPending;
  const eventMap = Object.fromEntries(events.map(e => [e.id, e]));

  // ── Revenue aggregation ──
  const totalGross = revenue.reduce((s, r) => s + (r.gross_revenue || 0), 0);
  const totalRefunds = revenue.reduce((s, r) => s + (r.refunds_amount || 0), 0);
  const totalTickets = revenue.reduce((s, r) => s + (r.tickets_sold || 0), 0);
  const totalFees = revenue.reduce((s, r) => s + (r.fees || 0), 0);
  const wpOrderTotal = wpOrders.reduce((s, o) => s + (o.total || 0), 0);

  // ── Unified ticket buyers (RSVP sources + WooCommerce) ──
  const [buyerSearch, setBuyerSearch] = useState("");
  const buyerMap = new Map();
  rsvps.forEach(r => {
    const key = (r.user_email || "").toLowerCase();
    if (!key) return;
    const existing = buyerMap.get(key) || { email: r.user_email, name: r.user_name, sources: new Set(), events: 0, firstSeen: r.created_date };
    existing.sources.add(r.source || "app");
    existing.events++;
    if (r.created_date < existing.firstSeen) existing.firstSeen = r.created_date;
    if (!existing.name && r.user_name) existing.name = r.user_name;
    buyerMap.set(key, existing);
  });
  wpOrders.forEach(o => {
    const key = (o.user_email || "").toLowerCase();
    if (!key) return;
    const existing = buyerMap.get(key) || { email: o.user_email, name: o.billing_name, sources: new Set(), events: 0, firstSeen: o.order_date };
    existing.sources.add("woocommerce");
    existing.events++;
    if (!existing.name && o.billing_name) existing.name = o.billing_name;
    buyerMap.set(key, existing);
  });
  const allBuyers = Array.from(buyerMap.values())
    .map(b => ({ ...b, sources: Array.from(b.sources) }))
    .sort((a, b) => b.events - a.events);
  const filteredBuyers = buyerSearch
    ? allBuyers.filter(b => (b.email + b.name).toLowerCase().includes(buyerSearch.toLowerCase()))
    : allBuyers;

  const toggle = (key) => setExpandedSection(expandedSection === key ? null : key);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Integration Dashboard</h1>
          <p className="text-slate-400 text-sm">All connected platform data in one place</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={isSyncing}
            onClick={() => { syncMutation.mutate("sync-wordpress"); syncMutation.mutate("sync-circle"); }}>
            {isSyncing ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <RefreshCw className="w-4 h-4 mr-1" />}
            Sync All
          </Button>
        </div>
      </div>

      {/* ── Revenue Overview ── */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatCard icon={DollarSign} label="Ticket Revenue" value={`$${totalGross.toFixed(0)}`} color="emerald" />
        <StatCard icon={TrendingUp} label="Net (after fees)" value={`$${(totalGross - totalFees).toFixed(0)}`} color="blue" />
        <StatCard icon={Ticket} label="Tickets Sold" value={totalTickets} color="indigo" />
        <StatCard icon={AlertCircle} label="Refunds" value={`${totalRefunds > 0 ? `-$${totalRefunds.toFixed(0)}` : '$0'}`} color="red" />
        <StatCard icon={ShoppingCart} label="WC Orders" value={`$${wpOrderTotal.toFixed(0)}`} sub={`${wpOrders.length} orders`} color="purple" />
      </div>

      {/* ── All Ticket Buyers ── */}
      <Section title="All Ticket Buyers" icon={Users} badge={allBuyers.length}
        expanded={expandedSection === "buyers"} onToggle={() => toggle("buyers")}>
        {allBuyers.length === 0 ? (
          <EmptyState text="No ticket buyers found. Sync Eventbrite, Humanitix, or WordPress to pull attendee data." />
        ) : (
          <>
            <div className="flex items-center gap-2 mb-3">
              <Input placeholder="Search by name or email..." value={buyerSearch} onChange={e => setBuyerSearch(e.target.value)}
                className="bg-[#0d0d24] border-slate-700 text-white text-sm flex-1" />
              <span className="text-xs text-slate-500 whitespace-nowrap">{filteredBuyers.length} of {allBuyers.length}</span>
            </div>
            <div className="space-y-1.5 max-h-[500px] overflow-y-auto">
              {filteredBuyers.slice(0, 200).map(b => (
                <div key={b.email} className="flex items-center justify-between bg-[#0d0d24] rounded-lg p-2.5 border border-slate-800">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white font-medium truncate">{b.name || "—"}</p>
                    <p className="text-xs text-slate-400 truncate">{b.email}</p>
                  </div>
                  <div className="flex items-center gap-2 ml-3 flex-shrink-0">
                    {b.sources.map(s => (
                      <PlatformBadge key={s} platform={s === "app" ? "manual" : s} />
                    ))}
                    <span className="text-xs text-slate-500 ml-1">{b.events} {b.events === 1 ? 'ticket' : 'tickets'}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </Section>

      {/* ── Revenue by Event ── */}
      <Section title="Ticket Revenue by Event" icon={DollarSign} badge={revenue.length}
        expanded={expandedSection === "revenue"} onToggle={() => toggle("revenue")}>
        {revenue.length === 0 ? (
          <EmptyState text="No revenue data yet. Sync events to pull ticket sales." />
        ) : (
          <div className="space-y-2">
            {revenue.map(r => {
              const ev = eventMap[r.event_id];
              return (
                <div key={r.id} className="flex items-center justify-between bg-[#0d0d24] rounded-lg p-3 border border-slate-800">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">{ev?.title || r.event_id}</p>
                    <div className="flex items-center gap-3 mt-1">
                      <PlatformBadge platform={r.platform} />
                      <span className="text-xs text-slate-500">{r.tickets_sold} tickets</span>
                      {r.refunds_count > 0 && <span className="text-xs text-red-400">{r.refunds_count} refunds</span>}
                      {r.last_sync && <span className="text-xs text-slate-600">Synced {format(new Date(r.last_sync), "MMM d, h:mm a")}</span>}
                    </div>
                  </div>
                  <div className="text-right ml-4">
                    <p className="text-lg font-bold text-emerald-400">${(r.gross_revenue || 0).toFixed(0)}</p>
                    {r.fees > 0 && <p className="text-[10px] text-slate-500">-${r.fees.toFixed(0)} fees</p>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Section>

      {/* ── Discount Codes ── */}
      <Section title="Discount & Promo Codes" icon={Tag} badge={discountCodes.length}
        expanded={expandedSection === "discounts"} onToggle={() => toggle("discounts")}>
        {discountCodes.length === 0 ? (
          <EmptyState text="No discount codes found. Sync Eventbrite events to pull promo codes." />
        ) : (
          <div className="grid gap-2">
            {discountCodes.map(d => (
              <div key={d.id} className="flex items-center justify-between bg-[#0d0d24] rounded-lg p-3 border border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <code className="bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded text-sm font-mono">{d.code}</code>
                    <PlatformBadge platform={d.platform} />
                    <StatusBadge status={d.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {d.discount_type === "percentage" ? `${d.discount_value}% off` : `$${d.discount_value} off`}
                    {d.quantity_total > 0 && ` · ${d.quantity_used}/${d.quantity_total} used`}
                    {d.end_date && ` · Expires ${format(new Date(d.end_date), "MMM d, yyyy")}`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* ── Eventbrite & Humanitix Event Sync ── */}
      <Section title="Event Ticket Sync" icon={Ticket} badge={events.filter(e => e.eventbrite_id || e.humanitix_id).length}
        expanded={expandedSection === "events"} onToggle={() => toggle("events")}>
        <div className="space-y-2">
          {events.slice(0, 20).map(ev => (
            <div key={ev.id} className="flex items-center justify-between bg-[#0d0d24] rounded-lg p-3 border border-slate-800">
              <div className="flex-1 min-w-0">
                <p className="text-sm text-white truncate">{ev.title}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs text-slate-500">{ev.date ? format(new Date(ev.date), "MMM d, yyyy") : "—"}</span>
                  {ev.eventbrite_id && <PlatformBadge platform="eventbrite" />}
                  {ev.humanitix_id && <PlatformBadge platform="humanitix" />}
                  {!ev.eventbrite_id && !ev.humanitix_id && <span className="text-[10px] text-slate-600">No ticket platform linked</span>}
                </div>
              </div>
              <div className="flex gap-1 ml-2">
                {(ev.eventbrite_id || true) && (
                  <Button size="sm" variant="outline" className="text-xs px-2 h-7"
                    disabled={syncEventFn.isPending}
                    onClick={() => syncEventFn.mutate({ fnName: "sync-eventbrite", eventId: ev.id })}>
                    EB
                  </Button>
                )}
                {(ev.humanitix_id || true) && (
                  <Button size="sm" variant="outline" className="text-xs px-2 h-7"
                    disabled={syncEventFn.isPending}
                    onClick={() => syncEventFn.mutate({ fnName: "sync-humanitix", eventId: ev.id })}>
                    HX
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* ── WooCommerce Orders ── */}
      <Section title="WooCommerce Orders" icon={ShoppingCart} badge={wpOrders.length}
        expanded={expandedSection === "orders"} onToggle={() => toggle("orders")}>
        {wpOrders.length === 0 ? (
          <EmptyState text="No WooCommerce orders synced yet." action={() => syncMutation.mutate("sync-wordpress")} actionLabel="Sync WordPress" />
        ) : (
          <>
            <div className="mb-3">
              <Input placeholder="Search orders by email or name..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                className="bg-[#0d0d24] border-slate-700 text-white text-sm" />
            </div>
            <div className="space-y-1.5 max-h-96 overflow-y-auto">
              {wpOrders
                .filter(o => !searchQuery || (o.user_email + o.billing_name).toLowerCase().includes(searchQuery.toLowerCase()))
                .map(o => (
                <div key={o.id} className="flex items-center justify-between bg-[#0d0d24] rounded-lg p-2.5 border border-slate-800">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-white font-medium">#{o.wc_order_id}</span>
                      <StatusBadge status={o.status} />
                    </div>
                    <p className="text-xs text-slate-400 truncate">{o.billing_name || o.user_email}</p>
                    <p className="text-[10px] text-slate-600">
                      {o.line_items?.map(li => li.name).join(", ") || "—"}
                      {o.order_date && ` · ${format(new Date(o.order_date), "MMM d, yyyy")}`}
                    </p>
                  </div>
                  <p className="text-sm font-bold text-emerald-400 ml-3">${(o.total || 0).toFixed(2)}</p>
                </div>
              ))}
            </div>
          </>
        )}
      </Section>

      {/* ── WooCommerce Products ── */}
      <Section title="WooCommerce Products" icon={Package} badge={wpProducts.length}
        expanded={expandedSection === "products"} onToggle={() => toggle("products")}>
        {wpProducts.length === 0 ? (
          <EmptyState text="No products synced yet." action={() => syncMutation.mutate("sync-wordpress")} actionLabel="Sync WordPress" />
        ) : (
          <div className="grid gap-2 md:grid-cols-2">
            {wpProducts.map(p => (
              <div key={p.id} className="flex items-center gap-3 bg-[#0d0d24] rounded-lg p-3 border border-slate-800">
                {p.image_url && <img src={p.image_url} alt="" className="w-12 h-12 rounded-lg object-cover flex-shrink-0" />}
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white font-medium truncate">{p.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <StatusBadge status={p.stock_status === "instock" ? "active" : "expired"} label={p.stock_status} />
                    <span className="text-xs text-slate-500">{p.product_type}</span>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-white">${(p.price || 0).toFixed(2)}</p>
                  {p.sale_price && <p className="text-[10px] text-emerald-400 line-through">${(p.regular_price || 0).toFixed(2)}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* ── WooCommerce Coupons ── */}
      <Section title="WooCommerce Coupons" icon={Tag} badge={wpCoupons.length}
        expanded={expandedSection === "coupons"} onToggle={() => toggle("coupons")}>
        {wpCoupons.length === 0 ? (
          <EmptyState text="No coupons synced yet." />
        ) : (
          <div className="grid gap-2">
            {wpCoupons.map(c => (
              <div key={c.id} className="flex items-center justify-between bg-[#0d0d24] rounded-lg p-3 border border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <code className="bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded text-sm font-mono uppercase">{c.code}</code>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {c.discount_type === "percent" ? `${c.amount}% off` : `$${c.amount} off`}
                    {c.usage_limit && ` · ${c.usage_count}/${c.usage_limit} used`}
                    {!c.usage_limit && c.usage_count > 0 && ` · ${c.usage_count} used`}
                    {c.expiry_date && ` · Expires ${format(new Date(c.expiry_date), "MMM d, yyyy")}`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* ── Circle.so Members ── */}
      <Section title="Circle.so Members" icon={Users} badge={circleMemberStats.synced}
        expanded={expandedSection === "circle-members"} onToggle={() => toggle("circle-members")}>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
          <div className="bg-[#0d0d24] rounded-lg p-3 border border-slate-800">
            <p className="text-[10px] text-slate-500 mb-1 uppercase tracking-wide">Synced</p>
            <p className="text-2xl font-bold text-cyan-400">{circleMemberStats.synced}</p>
            <p className="text-[10px] text-slate-600 mt-0.5">of {circleMemberStats.total} members</p>
          </div>
          <div className="bg-[#0d0d24] rounded-lg p-3 border border-slate-800">
            <p className="text-[10px] text-slate-500 mb-1 uppercase tracking-wide">Coverage</p>
            <p className="text-2xl font-bold text-emerald-400">
              {circleMemberStats.total ? Math.round((circleMemberStats.synced / circleMemberStats.total) * 100) : 0}%
            </p>
            <p className="text-[10px] text-slate-600 mt-0.5">linked to Circle</p>
          </div>
          <div className="bg-[#0d0d24] rounded-lg p-3 border border-slate-800">
            <p className="text-[10px] text-slate-500 mb-1 uppercase tracking-wide">Interests</p>
            <p className="text-2xl font-bold text-[#727CFF]">{circleMemberStats.totalInterests}</p>
            <p className="text-[10px] text-slate-600 mt-0.5">{circleMemberStats.withInterests} members tagged</p>
          </div>
          <div className="bg-[#0d0d24] rounded-lg p-3 border border-slate-800">
            <p className="text-[10px] text-slate-500 mb-1 uppercase tracking-wide">Last Sync</p>
            <p className="text-sm text-white font-semibold">
              {circleMemberStats.lastSync ? formatDistanceToNow(new Date(circleMemberStats.lastSync), { addSuffix: true }) : "Never"}
            </p>
            <p className="text-[10px] text-slate-600 mt-0.5">cron runs hourly</p>
          </div>
        </div>
        <Button
          size="sm"
          onClick={() => syncMutation.mutate("sync-circle")}
          disabled={syncMutation.isPending}
          className="w-full bg-cyan-600 hover:bg-cyan-700 text-white"
        >
          {syncMutation.isPending ? <Loader2 className="w-3 h-3 mr-2 animate-spin" /> : <RefreshCw className="w-3 h-3 mr-2" />}
          Sync members, spaces & posts now
        </Button>
      </Section>

      {/* ── Circle.so Spaces ── */}
      <Section title="Circle.so Spaces" icon={LayoutIcon} badge={circleSpaces.length}
        expanded={expandedSection === "spaces"} onToggle={() => toggle("spaces")}>
        {circleSpaces.length === 0 ? (
          <EmptyState text="No spaces synced yet." action={() => syncMutation.mutate("sync-circle")} actionLabel="Sync Circle.so" />
        ) : (
          <div className="grid gap-2 md:grid-cols-2">
            {circleSpaces.map(s => (
              <div key={s.id} className="bg-[#0d0d24] rounded-lg p-3 border border-slate-800">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-lg">{s.image_url || "💬"}</span>
                  <p className="text-sm text-white font-medium">{s.name}</p>
                  {s.is_private && <span className="text-[10px] bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded">Private</span>}
                </div>
                {s.description && <p className="text-xs text-slate-500 line-clamp-2">{s.description}</p>}
                <div className="flex gap-3 mt-2 text-xs text-slate-400">
                  <span>{s.member_count} members</span>
                  <span>{s.post_count} posts</span>
                  <span className="capitalize">{s.space_type}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* ── Circle.so Posts ── */}
      <Section title="Circle.so Recent Posts" icon={MessageSquare} badge={circlePosts.length}
        expanded={expandedSection === "posts"} onToggle={() => toggle("posts")}>
        {circlePosts.length === 0 ? (
          <EmptyState text="No posts synced yet." />
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {circlePosts.map(p => (
              <div key={p.id} className="bg-[#0d0d24] rounded-lg p-3 border border-slate-800">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-white font-medium">{p.title || "Untitled"}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {p.author_name} · {p.space_name}
                      {p.published_at && ` · ${format(new Date(p.published_at), "MMM d")}`}
                    </p>
                    {p.body_preview && <p className="text-xs text-slate-600 mt-1 line-clamp-2">{p.body_preview}</p>}
                  </div>
                  <div className="flex gap-2 ml-3 text-xs text-slate-500 flex-shrink-0">
                    <span>❤️ {p.likes_count}</span>
                    <span>💬 {p.comments_count}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}

/* ── Shared Components ── */

function StatCard({ icon: Icon, label, value, sub, color }) {
  const colors = {
    emerald: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    blue: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    indigo: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
    red: "bg-red-500/10 text-red-400 border-red-500/20",
    purple: "bg-purple-500/10 text-purple-400 border-purple-500/20",
  };
  return (
    <Card className={`p-4 border ${colors[color] || colors.indigo}`}>
      <Icon className="w-4 h-4 mb-1 opacity-60" />
      <p className="text-xl font-bold">{value}</p>
      <p className="text-[10px] uppercase tracking-wide opacity-50">{label}</p>
      {sub && <p className="text-[10px] opacity-40">{sub}</p>}
    </Card>
  );
}

function Section({ title, icon: Icon, badge, expanded, onToggle, children }) {
  return (
    <Card className="bg-[#12122a] border-slate-700/50 overflow-hidden">
      <button onClick={onToggle} className="w-full flex items-center justify-between p-4 hover:bg-slate-800/30 transition">
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4 text-indigo-400" />
          <h2 className="text-sm font-semibold text-white">{title}</h2>
          {badge > 0 && <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-1.5 py-0.5 rounded-full">{badge}</span>}
        </div>
        {expanded ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
      </button>
      {expanded && <div className="px-4 pb-4">{children}</div>}
    </Card>
  );
}

function PlatformBadge({ platform }) {
  const map = { eventbrite: { bg: "bg-orange-500/20", text: "text-orange-400", label: "Eventbrite" },
    humanitix: { bg: "bg-cyan-500/20", text: "text-cyan-400", label: "Humanitix" },
    woocommerce: { bg: "bg-purple-500/20", text: "text-purple-400", label: "WooCommerce" },
    manual: { bg: "bg-slate-500/20", text: "text-slate-400", label: "App" },
    app: { bg: "bg-slate-500/20", text: "text-slate-400", label: "App" },
    authnet: { bg: "bg-green-500/20", text: "text-green-400", label: "Authorize.net" } };
  const p = map[platform] || map.manual;
  return <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${p.bg} ${p.text}`}>{p.label}</span>;
}

function StatusBadge({ status, label }) {
  const display = label || status;
  const isGood = ["active", "completed", "going", "instock", "publish"].includes(status);
  const isBad = ["expired", "cancelled", "canceled", "refunded", "disabled", "failed"].includes(status);
  const color = isGood ? "text-emerald-400 bg-emerald-500/20" : isBad ? "text-red-400 bg-red-500/20" : "text-yellow-400 bg-yellow-500/20";
  return <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded capitalize ${color}`}>{display}</span>;
}

function EmptyState({ text, action, actionLabel }) {
  return (
    <div className="text-center py-6">
      <Globe className="w-6 h-6 text-slate-600 mx-auto mb-2" />
      <p className="text-slate-500 text-sm">{text}</p>
      {action && (
        <Button size="sm" variant="outline" className="mt-3" onClick={action}>
          <RefreshCw className="w-3 h-3 mr-1" /> {actionLabel}
        </Button>
      )}
    </div>
  );
}

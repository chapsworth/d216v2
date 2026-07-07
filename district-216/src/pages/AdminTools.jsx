import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/api/supabaseClient";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Activity, RefreshCw, Users, UserCheck, KeyRound, Upload, AlertTriangle, CheckCircle2, Loader2,
  Trash2, CalendarClock, MapPin, Ticket, Zap,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/AuthContext";
import { hasRole } from "@/lib/roles";
import { feedback } from "@/lib/feedback";

const STATUS_COLORS = {
  success: "text-emerald-300 border-emerald-500/40 bg-emerald-500/10",
  failure: "text-rose-300 border-rose-500/40 bg-rose-500/10",
  running: "text-amber-300 border-amber-500/40 bg-amber-500/10",
  unknown: "text-gray-300 border-gray-500/40 bg-gray-500/10",
};

function fmt(d) {
  if (!d) return "—";
  try { return new Date(d).toLocaleString(); } catch { return String(d); }
}

function TonightAtTheDoor() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["v_tonight_events"],
    queryFn: async () => {
      const { data, error } = await supabase.from("v_tonight_events").select("*").order("date");
      if (error) throw error;
      return data || [];
    },
    refetchInterval: 15000, // live-ish
  });

  React.useEffect(() => {
    const ch = supabase
      .channel("tonight-checkins")
      .on("postgres_changes", { event: "*", schema: "public", table: "event_check_ins" }, () => {
        qc.invalidateQueries({ queryKey: ["v_tonight_events"] });
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [qc]);

  return (
    <Card className="bg-gradient-to-br from-[#3210FC]/15 to-transparent border-[#3210FC]/30 p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-lg font-semibold text-white flex items-center gap-2">
          <CalendarClock className="w-5 h-5 text-[#727CFF]" /> Tonight At The Door
        </h3>
        <Badge variant="outline" className="text-emerald-300 border-emerald-500/40 bg-emerald-500/10">
          LIVE
        </Badge>
      </div>
      {isLoading ? (
        <p className="text-gray-400 text-sm">Loading…</p>
      ) : !data?.length ? (
        <p className="text-gray-400 text-sm">No events scheduled for today.</p>
      ) : (
        <div className="space-y-3">
          {data.map((e) => {
            const ratio = e.rsvp_count ? (e.check_in_count / e.rsvp_count) * 100 : 0;
            return (
              <div key={e.id} className="p-3 rounded-lg bg-black/30 border border-white/10">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-white font-semibold">{e.title}</div>
                  <div className="text-xs text-gray-400 flex items-center gap-1">
                    {e.location ? <><MapPin className="w-3 h-3" />{e.location}</> : null}
                  </div>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <div className="text-gray-300">
                    <span className="text-emerald-300 font-bold">{e.check_in_count || 0}</span>
                    <span className="text-gray-500"> / {e.rsvp_count || 0} RSVPs checked in</span>
                  </div>
                  <div className="text-xs text-gray-500">
                    {e.last_check_in ? `last: ${fmt(e.last_check_in)}` : "no check-ins yet"}
                  </div>
                </div>
                <div className="mt-2 h-1.5 bg-white/5 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#3210FC] to-[#727CFF] transition-all"
                    style={{ width: `${Math.min(100, ratio)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

function StaleCheckInCleanup() {
  const [days, setDays] = useState(90);
  const [busy, setBusy] = useState(false);
  const [moved, setMoved] = useState(null);
  const run = async () => {
    if (!confirm(`Archive check-ins older than ${days} days? They will be moved to event_check_ins_archive.`)) return;
    setBusy(true); setMoved(null);
    try {
      const { data, error } = await supabase.rpc("cleanup_old_check_ins", { days_old: Number(days) });
      if (error) throw error;
      setMoved(data);
      feedback.success();
      toast.success(`Archived ${data} check-in(s)`);
    } catch (e) {
      feedback.error();
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="bg-gray-900/40 border-white/[0.08] p-5">
      <h3 className="text-lg font-semibold text-white flex items-center gap-2 mb-2">
        <Trash2 className="w-5 h-5 text-[#727CFF]" /> Stale Check-In Cleanup
      </h3>
      <p className="text-sm text-gray-400 mb-4">
        Move check-ins older than N days into <code>event_check_ins_archive</code>. Reversible (data is preserved).
      </p>
      <div className="flex gap-2 items-center">
        <Input type="number" min="1" value={days} onChange={(e) => setDays(e.target.value)} className="w-32 bg-black/30 border-white/10 text-white" />
        <span className="text-sm text-gray-400">days</span>
        <Button onClick={run} disabled={busy} className="bg-[#3210FC] hover:bg-[#3210FC]/90">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Archive Now"}
        </Button>
        {moved !== null && <span className="text-emerald-300 text-sm">Archived {moved}</span>}
      </div>
    </Card>
  );
}

function TicketSyncTools() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(null);
  const [lastResult, setLastResult] = useState(null);

  const runSync = async (fn, body, label) => {
    setBusy(label); setLastResult(null);
    try {
      const { data, error } = await supabase.functions.invoke(fn, { body });
      if (error) throw error;
      setLastResult({ label, data });
      feedback.success();
      toast.success(`${label}: ${data?.events_processed ?? 0} events, ${data?.attendees_processed ?? data?.events_imported ?? 0} updates`);
      qc.invalidateQueries({ queryKey: ["v_integration_health"] });
    } catch (e) {
      feedback.error();
      toast.error(`${label}: ${e.message}`);
      setLastResult({ label, error: e.message });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card className="bg-gray-900/40 border-white/[0.08] p-5">
      <h3 className="text-lg font-semibold text-white flex items-center gap-2 mb-2">
        <Ticket className="w-5 h-5 text-[#727CFF]" /> Ticket Sync (Eventbrite + Humanitix)
      </h3>
      <p className="text-sm text-gray-400 mb-4">
        Pull events, venues, images, prices, and ticket buyers (name, email, phone, ticket type, amount paid, barcode).
        <span className="block text-xs text-gray-500 mt-1">Use "Refresh Metadata" for a fast event-only refresh. Use "Full Sync" to also pull all attendees (slower).</span>
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-3 rounded-lg bg-black/30 border border-white/5">
          <div className="text-sm font-medium text-white mb-2 flex items-center gap-1"><Zap className="w-4 h-4 text-amber-300" /> Eventbrite</div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={!!busy} onClick={() => runSync("sync-eventbrite", { events_only: true }, "EB metadata")}>
              {busy === "EB metadata" ? <Loader2 className="w-3 h-3 animate-spin" /> : "Refresh Metadata"}
            </Button>
            <Button size="sm" disabled={!!busy} className="bg-[#3210FC] hover:bg-[#3210FC]/90" onClick={() => runSync("sync-eventbrite", {}, "EB full")}>
              {busy === "EB full" ? <Loader2 className="w-3 h-3 animate-spin" /> : "Full Sync"}
            </Button>
          </div>
        </div>
        <div className="p-3 rounded-lg bg-black/30 border border-white/5">
          <div className="text-sm font-medium text-white mb-2 flex items-center gap-1"><Zap className="w-4 h-4 text-pink-300" /> Humanitix</div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={!!busy} onClick={() => runSync("sync-humanitix", { events_only: true }, "HX metadata")}>
              {busy === "HX metadata" ? <Loader2 className="w-3 h-3 animate-spin" /> : "Refresh Metadata"}
            </Button>
            <Button size="sm" disabled={!!busy} className="bg-[#3210FC] hover:bg-[#3210FC]/90" onClick={() => runSync("sync-humanitix", {}, "HX full")}>
              {busy === "HX full" ? <Loader2 className="w-3 h-3 animate-spin" /> : "Full Sync"}
            </Button>
          </div>
        </div>
      </div>
      <div className="mt-3">
        <Button size="sm" variant="outline" disabled={!!busy} onClick={() => runSync("scheduled-sync-tickets", {}, "Scheduled run")}>
          {busy === "Scheduled run" ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <RefreshCw className="w-3 h-3 mr-1" />}
          Run Scheduled Sync (per-event, all upcoming)
        </Button>
      </div>
      {lastResult && (
        <pre className="mt-3 p-2 bg-black/40 rounded text-[11px] text-gray-300 overflow-x-auto max-h-48">{JSON.stringify(lastResult, null, 2)}</pre>
      )}
    </Card>
  );
}

function IntegrationHealth() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["v_integration_health"],
    queryFn: async () => {
      const { data, error } = await supabase.from("v_integration_health").select("*").order("source");
      if (error) throw error;
      return data || [];
    },
    refetchInterval: 30000,
  });

  return (
    <Card className="bg-gray-900/40 border-white/[0.08] p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-white flex items-center gap-2">
          <Activity className="w-5 h-5 text-[#727CFF]" /> Integration Health
        </h3>
        <Button size="sm" variant="outline" onClick={() => qc.invalidateQueries({ queryKey: ["v_integration_health"] })}>
          <RefreshCw className="w-4 h-4 mr-1" /> Refresh
        </Button>
      </div>
      {isLoading ? (
        <p className="text-gray-400 text-sm">Loading…</p>
      ) : !data?.length ? (
        <p className="text-gray-400 text-sm">No sync activity in the last 30 days.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-gray-400 border-b border-white/10">
              <tr>
                <th className="py-2 pr-3">Source</th>
                <th className="py-2 pr-3">Last Run</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">24h ✓ / ✗</th>
                <th className="py-2 pr-3">30d ✓ / ✗</th>
                <th className="py-2 pr-3">Last Error</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.source} className="border-b border-white/5">
                  <td className="py-2 pr-3 text-white font-medium">{row.source}</td>
                  <td className="py-2 pr-3 text-gray-300">{fmt(row.last_run)}</td>
                  <td className="py-2 pr-3">
                    <Badge variant="outline" className={STATUS_COLORS[row.last_status] || STATUS_COLORS.unknown}>
                      {row.last_status || "unknown"}
                    </Badge>
                  </td>
                  <td className="py-2 pr-3 text-gray-300">
                    <span className="text-emerald-300">{row.success_24h || 0}</span> /{" "}
                    <span className="text-rose-300">{row.failure_24h || 0}</span>
                  </td>
                  <td className="py-2 pr-3 text-gray-300">
                    <span className="text-emerald-300">{row.success_30d || 0}</span> /{" "}
                    <span className="text-rose-300">{row.failure_30d || 0}</span>
                  </td>
                  <td className="py-2 pr-3 text-rose-300/80 text-xs max-w-[24ch] truncate" title={row.last_error || ""}>
                    {row.last_error || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function StaffBackfill() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const run = async () => {
    setBusy(true); setResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("staff-tools", {
        body: { action: "staff_backfill" },
      });
      if (error) throw error;
      setResult(data);
      feedback.success();
      toast.success(`Staff sync done — ${data.created?.length || 0} created, ${data.updated?.length || 0} updated`);
    } catch (e) {
      feedback.error();
      toast.error(`Backfill failed: ${e.message}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="bg-gray-900/40 border-white/[0.08] p-5">
      <h3 className="text-lg font-semibold text-white flex items-center gap-2 mb-2">
        <UserCheck className="w-5 h-5 text-[#727CFF]" /> Staff Auth Backfill
      </h3>
      <p className="text-sm text-gray-400 mb-4">
        Ensure every <code>members</code> row with role <code>admin</code>, <code>manager</code>, or{" "}
        <code>volunteer</code> has a confirmed <code>auth.users</code> account and a <code>users</code> roster row.
        Members never get accounts.
      </p>
      <Button onClick={run} disabled={busy} className="bg-[#3210FC] hover:bg-[#3210FC]/90">
        {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <UserCheck className="w-4 h-4 mr-2" />}
        Run Backfill
      </Button>
      {result && (
        <pre className="mt-4 text-xs bg-black/40 border border-white/5 rounded-lg p-3 text-gray-300 max-h-60 overflow-auto">
          {JSON.stringify(result, null, 2)}
        </pre>
      )}
    </Card>
  );
}

function BulkRoleTier() {
  const [roleCsv, setRoleCsv] = useState("");
  const [tierCsv, setTierCsv] = useState("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState([]);

  const parseCsv = (txt, k) => txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const [email, val] = l.split(",").map((s) => s.trim());
    return { email, [k]: val };
  });

  const run = async (action, rows) => {
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("staff-tools", {
        body: { action, rows },
      });
      if (error) throw error;
      setResults(data.results || []);
      feedback.success();
      const ok = (data.results || []).filter((r) => r.ok).length;
      toast.success(`${ok}/${rows.length} updated`);
    } catch (e) {
      feedback.error();
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="bg-gray-900/40 border-white/[0.08] p-5">
      <h3 className="text-lg font-semibold text-white flex items-center gap-2 mb-2">
        <Upload className="w-5 h-5 text-[#727CFF]" /> Bulk Role / Tier
      </h3>
      <p className="text-sm text-gray-400 mb-4">
        Paste CSV rows: <code>email,role</code> (admin|manager|volunteer) or <code>email,tier</code>{" "}
        (online|tdh|marquee|business). One row per line.
      </p>
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="text-sm text-gray-300 mb-1 block">Roles (email,role)</label>
          <Textarea
            value={roleCsv}
            onChange={(e) => setRoleCsv(e.target.value)}
            placeholder="becca.solodon@gmail.com,manager"
            className="h-32 bg-black/30 border-white/10 text-white"
          />
          <Button
            disabled={busy || !roleCsv.trim()}
            onClick={() => run("bulk_set_role", parseCsv(roleCsv, "role"))}
            className="mt-2 bg-[#3210FC] hover:bg-[#3210FC]/90"
            size="sm"
          >
            Apply Roles
          </Button>
        </div>
        <div>
          <label className="text-sm text-gray-300 mb-1 block">Tiers (email,tier)</label>
          <Textarea
            value={tierCsv}
            onChange={(e) => setTierCsv(e.target.value)}
            placeholder="member@example.com,marquee"
            className="h-32 bg-black/30 border-white/10 text-white"
          />
          <Button
            disabled={busy || !tierCsv.trim()}
            onClick={() => run("bulk_set_tier", parseCsv(tierCsv, "tier"))}
            className="mt-2 bg-[#3210FC] hover:bg-[#3210FC]/90"
            size="sm"
          >
            Apply Tiers
          </Button>
        </div>
      </div>
      {results.length > 0 && (
        <div className="mt-4 max-h-48 overflow-auto text-xs bg-black/40 border border-white/5 rounded-lg p-3">
          {results.map((r, i) => (
            <div key={i} className={r.ok ? "text-emerald-300" : "text-rose-300"}>
              {r.ok ? "✓" : "✗"} {r.email} {r.role || r.tier || ""}{" "}
              {!r.ok && <span className="opacity-70">— {r.error}</span>}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function ImpersonateStaff() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState(null);

  const run = async () => {
    setBusy(true); setLink(null);
    try {
      const { data, error } = await supabase.functions.invoke("staff-tools", {
        body: { action: "impersonate", email: email.toLowerCase().trim() },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setLink(data.action_link);
      feedback.success();
      toast.success(`Magic link generated for ${email}`);
    } catch (e) {
      feedback.error();
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="bg-gray-900/40 border-white/[0.08] p-5">
      <h3 className="text-lg font-semibold text-white flex items-center gap-2 mb-2">
        <KeyRound className="w-5 h-5 text-[#727CFF]" /> Impersonate Staff
      </h3>
      <p className="text-sm text-gray-400 mb-4">
        Generates a one-time magic link for a STAFF email. Members cannot be impersonated. Open in an incognito window.
      </p>
      <div className="flex gap-2">
        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="staff@district216.com"
          className="bg-black/30 border-white/10 text-white"
        />
        <Button onClick={run} disabled={busy || !email} className="bg-[#3210FC] hover:bg-[#3210FC]/90">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Generate"}
        </Button>
      </div>
      {link && (
        <div className="mt-4 p-3 bg-black/40 border border-emerald-500/30 rounded-lg">
          <div className="text-xs text-emerald-300 mb-1 flex items-center gap-1">
            <CheckCircle2 className="w-4 h-4" /> Magic link (single use)
          </div>
          <a href={link} target="_blank" rel="noopener noreferrer" className="text-[#727CFF] break-all text-xs underline">
            {link}
          </a>
        </div>
      )}
    </Card>
  );
}

export default function AdminTools() {
  const { user } = useAuth();
  const isAdmin = hasRole(user, "admin");
  if (!user) return null;
  if (!isAdmin) {
    return (
      <div className="d216-page">
        <div className="d216-main">
          <div className="d216-content-narrow">
            <Card className="bg-gradient-to-br from-red-900/20 to-transparent border-red-500/50 p-12 text-center">
              <AlertTriangle className="w-16 h-16 text-red-400 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-white mb-3">Admin Access Required</h2>
            </Card>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="d216-page">
      <div className="d216-main">
        <div className="d216-content-narrow space-y-6">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2 flex items-center gap-2">
              <Users className="w-7 h-7 text-[#727CFF]" /> Admin Tools
            </h1>
            <p className="text-gray-400">Health, staff provisioning, bulk updates, and impersonation.</p>
          </div>
          <IntegrationHealth />
          <TicketSyncTools />
          <TonightAtTheDoor />
          <StaffBackfill />
          <BulkRoleTier />
          <ImpersonateStaff />
          <StaleCheckInCleanup />
        </div>
      </div>
    </div>
  );
}

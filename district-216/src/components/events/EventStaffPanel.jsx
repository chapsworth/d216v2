import React, { useMemo, useState, useEffect } from "react";
import { supabase } from "@/api/supabaseClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/AuthContext";
import { useCheckInSuccess } from "@/components/shared/CheckInSuccessBanner";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Search, CheckCircle2, UserPlus, Ticket, Crown, Mail, Phone,
  Star, Users, Undo2, ShieldCheck, ExternalLink, Gift, ClipboardList,
  Pencil, ChevronDown, ChevronUp, Plus
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { toast } from "sonner";
import { format } from "date-fns";
import { hasRole, isAdmin } from "@/lib/roles";
import { GUEST_LIMITS, COMP_LIMITS } from "@/lib/membership";
import { notifyStaff, notifyUsers } from "@/lib/notify";
import feedback from "@/lib/feedback";

// Mirror of mobile EventDetailScreen TIER_COLOR_MAP / ROLE_COLOR_MAP — keeps
// the staff console visually consistent across web and native.
const TIER_BADGE_CLASS = {
  online:   "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  tdh:      "bg-blue-500/15 text-blue-300 border-blue-500/30",
  marquee:  "bg-purple-500/15 text-purple-300 border-purple-500/30",
  business: "bg-orange-500/15 text-orange-300 border-orange-500/30",
};
const ROLE_BADGE_CLASS = {
  admin:     "bg-rose-500/15 text-rose-300 border-rose-500/30",
  manager:   "bg-amber-500/15 text-amber-300 border-amber-500/30",
  volunteer: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  member:    "bg-white/5 text-white/70 border-white/10",
};

/**
 * EventStaffPanel
 * Single unified staff console embedded in EventDetail. Provides:
 *  • Name/email search across members + RSVPs + Eventbrite/Humanitix orders
 *  • One-click check-in (writes to event_check_ins for this event → analytics)
 *  • Per-result detail card (membership tier, RSVP status, ticket type)
 *  • Recent check-ins for this event
 * Renders nothing for non-staff users.
 */
export default function EventStaffPanel({ event }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { showCheckInSuccess } = useCheckInSuccess();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("all"); // all | checked_in | not_yet
  const [filterTier, setFilterTier] = useState("all");
  const [filterRole, setFilterRole] = useState("all");
  const [expandedEmail, setExpandedEmail] = useState(null);
  const [guestPromptOpen, setGuestPromptOpen] = useState(false);
  const [guestPromptMember, setGuestPromptMember] = useState(null);
  const [guestNameDraft, setGuestNameDraft] = useState("");
  const [compPromptOpen, setCompPromptOpen] = useState(false);
  const [compPromptMember, setCompPromptMember] = useState(null);
  const [compNameDraft, setCompNameDraft] = useState("");
  const [compReasonDraft, setCompReasonDraft] = useState("VIP");
  // Admin-only standalone comp (no sponsoring member)
  const [adminCompOpen, setAdminCompOpen] = useState(false);
  const [adminCompName, setAdminCompName] = useState("");
  const [adminCompEmail, setAdminCompEmail] = useState("");
  const [adminCompReason, setAdminCompReason] = useState("VIP");
  const [taskPromptOpen, setTaskPromptOpen] = useState(false);
  const [taskPromptSubject, setTaskPromptSubject] = useState(null);
  const [taskShiftId, setTaskShiftId] = useState("");

  // Only staff (volunteer+) can use this panel
  const canUse = user && hasRole(user, "volunteer");

  // Fire-and-forget confirmation email; never blocks the UI
  const sendCheckInEmail = (subject) => {
    if (!subject?.email) return;
    supabase.functions
      .invoke("send-email", {
        body: {
          to: subject.email,
          subject: `You're checked in: ${event.title}`,
          html: `
            <div style="font-family:system-ui,sans-serif;background:#0f0a2e;color:#fff;padding:24px;border-radius:12px;max-width:520px">
              <h2 style="margin:0 0 12px;color:#727CFF">You're in! 🎉</h2>
              <p>Hi ${subject.name || "there"},</p>
              <p>You've just been checked in at <b>${event.title}</b>.</p>
              <p style="color:#aaa;font-size:13px">
                ${event.location || ""}<br/>
                ${event.date ? new Date(event.date).toLocaleString() : ""}
              </p>
              <p style="color:#aaa;font-size:12px;margin-top:24px">— District 216</p>
            </div>
          `,
        },
      })
      .catch(() => { /* swallow — email is best-effort */ });
  };

  // Pull members, RSVPs, and ticket records once; filter client-side for speed
  const { data: members = [] } = useQuery({
    queryKey: ["event-staff-panel-members"],
    queryFn: async () => {
      const { data } = await supabase.from("members").select(
        "id, name, full_name, email, created_by, phone, membership_tier, role, guests_used_this_year, comps_used_this_year"
      );
      return data || [];
    },
    enabled: canUse,
    staleTime: 1000 * 30,
  });

  // Volunteer shifts for this event (for inline task assignment)
  const { data: volunteerShifts = [] } = useQuery({
    queryKey: ["event-staff-panel-shifts", event.id],
    queryFn: async () => {
      const { data } = await supabase.from("volunteer_shifts")
        .select("id, role_id, role_name, start_time, end_time, location, positions_available, positions_filled")
        .eq("event_id", event.id);
      return data || [];
    },
    enabled: canUse,
  });

  const { data: existingAssignments = [] } = useQuery({
    queryKey: ["event-staff-panel-assignments", event.id],
    queryFn: async () => {
      const { data } = await supabase.from("volunteer_assignments")
        .select("id, shift_id, role_name, volunteer_email, volunteer_name, status")
        .eq("event_id", event.id);
      return data || [];
    },
    enabled: canUse,
  });

  const { data: guestEntries = [] } = useQuery({
    queryKey: ["event-staff-panel-guests", event.id],
    queryFn: async () => {
      const { data } = await supabase.from("guest_entries")
        .select("id, guest_name, member_email, member_name, status, check_in_time")
        .eq("event_id", event.id)
        .order("check_in_time", { ascending: false })
        .limit(200);
      return data || [];
    },
    enabled: canUse,
    refetchInterval: 5000,
  });

  const { data: compsList = [] } = useQuery({
    queryKey: ["event-staff-panel-comps", event.id],
    queryFn: async () => {
      const { data } = await supabase.from("comps")
        .select("id, name, role, status, check_in_time, notes, approved_by")
        .eq("event_id", event.id)
        .order("check_in_time", { ascending: false })
        .limit(200);
      return data || [];
    },
    enabled: canUse,
    refetchInterval: 5000,
  });

  const { data: rsvps = [] } = useQuery({
    queryKey: ["event-staff-panel-rsvps", event.id],
    queryFn: async () => {
      const { data } = await supabase.from("rsvps")
        .select("id, user_email, user_name, status, source, guest_count, check_in_code, ticket_type, amount_paid, phone, external_id, barcode")
        .eq("event_id", event.id);
      return data || [];
    },
    enabled: canUse,
  });

  // Eventbrite/Humanitix attendees are stored in `rsvps` with source set
  // by the sync functions — surface those as "ticket holders"
  const ticketOrders = useMemo(
    () => rsvps.filter((r) => r.source === "eventbrite" || r.source === "humanitix"),
    [rsvps]
  );

  const { data: checkIns = [] } = useQuery({
    queryKey: ["event-staff-panel-checkins", event.id],
    queryFn: async () => {
      const { data } = await supabase.from("event_check_ins")
        .select("*")
        .eq("event_id", event.id)
        .order("check_in_time", { ascending: false })
        .limit(100);
      return data || [];
    },
    enabled: canUse,
    refetchInterval: 5000,
  });

  // Active subscriptions, used to render SUB/YEARLY pill next to tier badge
  // (parity with mobile StaffPeopleScreen + EventDetailScreen behavior).
  const { data: activeSubs = [] } = useQuery({
    queryKey: ["event-staff-panel-subs"],
    queryFn: async () => {
      const { data } = await supabase
        .from("subscriptions")
        .select("user_email, billing_cycle, status")
        .eq("status", "active");
      return data || [];
    },
    enabled: canUse,
    staleTime: 60_000,
  });
  const subByEmail = useMemo(() => {
    const m = new Map();
    activeSubs.forEach((s) => {
      if (s.user_email) m.set(s.user_email.toLowerCase(), s);
    });
    return m;
  }, [activeSubs]);

  // Realtime: instantly reflect webhook-driven RSVP and check-in changes
  // so staff never need to manually press "sync".
  useEffect(() => {
    if (!canUse || !event?.id) return;
    const channel = supabase
      .channel(`event-staff-${event.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rsvps", filter: `event_id=eq.${event.id}` },
        () => queryClient.invalidateQueries({ queryKey: ["event-staff-panel-rsvps", event.id] })
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "event_check_ins", filter: `event_id=eq.${event.id}` },
        () => queryClient.invalidateQueries({ queryKey: ["event-staff-panel-checkins", event.id] })
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [canUse, event?.id, queryClient]);

  // Build a unified searchable index of subjects
  const subjects = useMemo(() => {
    const map = new Map();
    const put = (key, subject) => {
      if (!key) return;
      const k = key.toLowerCase();
      const existing = map.get(k) || {};
      map.set(k, { ...existing, ...subject });
    };

    members.forEach((m) => {
      const email = (m.email || m.created_by || "").toLowerCase();
      put(email, {
        kind: "member",
        email,
        name: m.name || m.full_name || email,
        phone: m.phone,
        membership_tier: m.membership_tier,
        role: m.role,
        member_id: m.id,
        guests_used_this_year: m.guests_used_this_year || 0,
        comps_used_this_year: m.comps_used_this_year || 0,
      });
    });

    rsvps.forEach((r) => {
      const email = (r.user_email || "").toLowerCase();
      put(email, {
        email,
        name: r.user_name || email,
        rsvp_status: r.status,
        rsvp_source: r.source,
        // Surface ticket-buyer fields regardless of source so staff search
        // can return phone numbers and ticket details for any RSVP.
        phone: r.phone,
        ticket_type: r.ticket_type,
        amount_paid: r.amount_paid,
        external_id: r.external_id,
        barcode: r.barcode,
        // If RSVP came from Eventbrite/Humanitix, surface as ticket holder
        ...(r.source === "eventbrite" || r.source === "humanitix"
          ? {
              kind: "ticket_holder",
              ticket_source: r.source,
              ticket_order_id: r.check_in_code,
              guest_count: r.guest_count,
            }
          : {}),
      });
    });

    // Surface every guest_entry as its own searchable subject so guest names
    // (and their sponsoring member) show up in the staff search.
    guestEntries.forEach((g) => {
      const sponsorEmail = (g.member_email || "").toLowerCase();
      const syntheticEmail = `guest+${g.id}@d216.local`;
      put(`guest:${g.id}`, {
        kind: "guest",
        email: syntheticEmail,
        name: g.guest_name || "Guest",
        sponsor_email: sponsorEmail,
        sponsor_name: g.member_name || sponsorEmail,
        guest_id: g.id,
        guest_status: g.status,
        guest_check_in_time: g.check_in_time,
      });
    });

    return Array.from(map.values());
  }, [members, rsvps, guestEntries]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtersActive = filterStatus !== "all" || filterTier !== "all" || filterRole !== "all";
    if (!q && !filtersActive) return [];
    let list = subjects;
    if (q) {
      list = list.filter((s) =>
        s.name?.toLowerCase().includes(q) ||
        s.email?.toLowerCase().includes(q) ||
        s.sponsor_name?.toLowerCase().includes(q) ||
        s.sponsor_email?.toLowerCase().includes(q)
      );
    }
    if (filterTier !== "all") {
      list = list.filter((s) => String(s.membership_tier || "").toLowerCase() === filterTier);
    }
    if (filterRole !== "all") {
      list = list.filter((s) => String(s.role || "member").toLowerCase() === filterRole);
    }
    if (filterStatus !== "all") {
      list = list.filter((s) => {
        const checked = isCheckedIn(s.email);
        return filterStatus === "checked_in" ? checked : !checked;
      });
    }
    return list.slice(0, 200);
  }, [subjects, searchQuery, filterStatus, filterTier, filterRole, checkIns]);

  const isCheckedIn = (email) =>
    checkIns.some((c) => (c.user_email || "").toLowerCase() === email && !c.checked_out_at);

  // ---- Mutations ----------------------------------------------------------
  const checkInMutation = useMutation({
    mutationFn: async (subject) => {
      const { error } = await supabase.from("event_check_ins").insert({
        event_id: event.id,
        user_email: subject.email,
        user_name: subject.name,
        member_id: subject.member_id || null,
        check_in_time: new Date().toISOString(),
        check_in_method: "staff_search",
      });
      if (error) throw error;
      return subject;
    },
    onSuccess: (subject) => {
      queryClient.invalidateQueries({ queryKey: ["event-staff-panel-checkins", event.id] });
      const sub = [
        subject.membership_tier ? `${subject.membership_tier} member` : null,
        subject.ticket_type ? `${subject.ticket_type} ticket` : null,
      ].filter(Boolean).join(" · ") || event.title;
      showCheckInSuccess({ name: subject.name, sublabel: sub });
      feedback.success();
      sendCheckInEmail(subject);
      // Notify staff so admins/managers see who's coming through the door.
      notifyStaff({
        title: "Check-in",
        body: `${subject.name} — ${event.title}${subject.membership_tier ? ` (${subject.membership_tier})` : ''}`,
        type: "check_in",
        actionUrl: `/EventDetail?id=${event.id}`,
      }).catch(() => {});
    },
    onError: (e) => { feedback.error(); toast.error(`Check-in failed: ${e.message}`); },
  });

  // Unified undo: works for plain member check-ins, comp rows, and guest rows.
  // For each variant we delete the originating row and decrement any annual counter.
  const undoCheckInMutation = useMutation({
    mutationFn: async (payload) => {
      // Backwards-compat: callers can pass a plain email string for member rows.
      const arg = typeof payload === "string" ? { type: "member", email: payload } : payload;

      if (arg.type === "comp") {
        // arg: { type, compId, memberEmail, checkInId? }
        const { error: dErr } = await supabase.from("comps").delete().eq("id", arg.compId);
        if (dErr) throw dErr;
        if (arg.checkInId) {
          await supabase.from("event_check_ins").delete().eq("id", arg.checkInId);
        } else if (arg.compEmailMarker) {
          await supabase.from("event_check_ins").delete()
            .eq("event_id", event.id).eq("user_email", arg.compEmailMarker);
        }
        if (arg.memberId) {
          await supabase.rpc("decrement_comps_used", { p_member_id: arg.memberId });
        }
        return;
      }

      if (arg.type === "guest") {
        // arg: { type, guestId, memberId }
        const { error: dErr } = await supabase.from("guest_entries").delete().eq("id", arg.guestId);
        if (dErr) throw dErr;
        if (arg.memberId) {
          await supabase.rpc("decrement_guests_used", { p_member_id: arg.memberId });
        }
        return;
      }

      // Default: plain member check-in by email.
      const target = checkIns.find((c) => (c.user_email || "").toLowerCase() === arg.email && !c.checked_out_at);
      if (!target) throw new Error("Not checked in");
      const { error } = await supabase.from("event_check_ins").delete().eq("id", target.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["event-staff-panel-checkins", event.id] });
      queryClient.invalidateQueries({ queryKey: ["event-staff-panel-guests", event.id] });
      queryClient.invalidateQueries({ queryKey: ["event-staff-panel-comps", event.id] });
      queryClient.invalidateQueries({ queryKey: ["event-staff-panel-members"] });
      toast.success("Check-in removed");
    },
    onError: (e) => toast.error(e.message),
  });

  const addGuestMutation = useMutation({
    mutationFn: async ({ member, guestName }) => {
      if (!member?.member_id) throw new Error("Member required");
      const { error: rpcErr } = await supabase.rpc("increment_guests_used", {
        p_member_id: member.member_id,
        p_force: isAdmin(user),
      });
      if (rpcErr) throw new Error(rpcErr.message);
      const { error } = await supabase.from("guest_entries").insert({
        event_id: event.id,
        member_email: member.email,
        member_name: member.name,
        guest_name: guestName,
        check_in_time: new Date().toISOString(),
        status: "checked_in",
      });
      if (error) {
        await supabase.rpc("decrement_guests_used", { p_member_id: member.member_id });
        throw error;
      }

      // Mirror as an event_check_ins row so analytics + counts pick it up.
      // Synthetic email pattern guest+... is what attendance_history view
      // classifies as a guest attendee.
      await supabase.from("event_check_ins").insert({
        event_id: event.id,
        user_email: `guest+${member.email}+${Date.now()}@d216.local`,
        user_name: guestName,
        check_in_time: new Date().toISOString(),
        check_in_method: "manual",
        notes: `Guest of ${member.name}`,
      });

      return { member, guestName };
    },
    onSuccess: ({ member, guestName }) => {
      queryClient.invalidateQueries({ queryKey: ["event-staff-panel-members"] });
      queryClient.invalidateQueries({ queryKey: ["event-staff-panel-checkins", event.id] });
      setGuestPromptOpen(false);
      setGuestNameDraft("");
      setGuestPromptMember(null);
      showCheckInSuccess({
        title: "Guest checked in!",
        name: guestName,
        sublabel: `Guest of ${member.name}`,
      });
      sendCheckInEmail({
        email: member.email,
        name: member.name,
      });
    },
    onError: (e) => toast.error(e.message),
  });

  const addCompMutation = useMutation({
    mutationFn: async ({ member, compName, reason }) => {
      if (!member?.member_id) throw new Error("Member required");
      // Race-safe increment + tier-limit check (admins bypass via p_force).
      const { error: rpcErr } = await supabase.rpc("increment_comps_used", {
        p_member_id: member.member_id,
        p_force: isAdmin(user),
      });
      if (rpcErr) throw new Error(rpcErr.message);

      const { error: compErr } = await supabase.from("comps").insert({
        event_id: event.id,
        name: compName,
        email: null,
        role: reason || "VIP",
        notes: `Comp of ${member.name} (${member.membership_tier} member)`,
        status: "checked_in",
        check_in_time: new Date().toISOString(),
        approved_by: user?.email,
      });
      if (compErr) {
        await supabase.rpc("decrement_comps_used", { p_member_id: member.member_id });
        throw compErr;
      }

      // Mirror as an event_check_ins row so analytics + counts pick it up.
      await supabase.from("event_check_ins").insert({
        event_id: event.id,
        user_email: `comp+${member.email}+${Date.now()}@d216.local`,
        user_name: compName,
        check_in_time: new Date().toISOString(),
        check_in_method: "manual",
        is_vip: true,
        notes: `Comp of ${member.name}`,
      });

      return { member, compName };
    },
    onSuccess: ({ member, compName }) => {
      queryClient.invalidateQueries({ queryKey: ["event-staff-panel-members"] });
      queryClient.invalidateQueries({ queryKey: ["event-staff-panel-checkins", event.id] });
      setCompPromptOpen(false);
      setCompPromptMember(null);
      setCompNameDraft("");
      setCompReasonDraft("VIP");
      showCheckInSuccess({
        title: "Comp checked in!",
        name: compName,
        sublabel: `Comp of ${member.name}`,
      });
    },
    onError: (e) => toast.error(e.message),
  });

  // Admin-only: issue a comp with no sponsoring member. Counters untouched
  // because there is no member to attribute it to. The comps row records
  // approved_by so we can audit who issued it.
  const issueAdminCompMutation = useMutation({
    mutationFn: async ({ name, email, reason }) => {
      if (!isAdmin(user)) throw new Error("Admin only");
      const trimmedName = name.trim();
      if (!trimmedName) throw new Error("Comp recipient name required");
      const { error: compErr } = await supabase.from("comps").insert({
        event_id: event.id,
        name: trimmedName,
        email: email.trim() || null,
        role: reason || "VIP",
        notes: `Issued by admin ${user?.email || ""}`.trim(),
        status: "checked_in",
        check_in_time: new Date().toISOString(),
        approved_by: user?.email,
      });
      if (compErr) throw compErr;
      await supabase.from("event_check_ins").insert({
        event_id: event.id,
        user_email: email.trim() || `comp+admin+${Date.now()}@d216.local`,
        user_name: trimmedName,
        check_in_time: new Date().toISOString(),
        check_in_method: "manual",
        is_vip: true,
        notes: `Admin comp by ${user?.email || ""}`.trim(),
      });
      return { name: trimmedName };
    },
    onSuccess: ({ name }) => {
      queryClient.invalidateQueries({ queryKey: ["event-staff-panel-checkins", event.id] });
      queryClient.invalidateQueries({ queryKey: ["event-staff-panel-comps", event.id] });
      setAdminCompOpen(false);
      setAdminCompName("");
      setAdminCompEmail("");
      setAdminCompReason("VIP");
      showCheckInSuccess({
        title: "Comp checked in!",
        name,
        sublabel: "Issued by admin",
      });
    },
    onError: (e) => toast.error(e.message),
  });

  const assignTaskMutation = useMutation({
    mutationFn: async ({ subject, shiftId }) => {
      const shift = volunteerShifts.find((s) => s.id === shiftId);
      if (!shift) throw new Error("Pick a shift first");
      const { error } = await supabase.from("volunteer_assignments").insert({
        event_id: event.id,
        shift_id: shift.id,
        role_name: shift.role_name || "Volunteer",
        volunteer_email: subject.email,
        volunteer_name: subject.name,
        status: "assigned",
      });
      if (error) throw error;
      await supabase.from("volunteer_shifts").update({
        positions_filled: (shift.positions_filled || 0) + 1,
      }).eq("id", shift.id);
      return { subject, shift };
    },
    onSuccess: ({ subject, shift }) => {
      queryClient.invalidateQueries({ queryKey: ["event-staff-panel-assignments", event.id] });
      queryClient.invalidateQueries({ queryKey: ["event-staff-panel-shifts", event.id] });
      setTaskPromptOpen(false);
      setTaskPromptSubject(null);
      setTaskShiftId("");
      toast.success(`Assigned ${subject.name} to ${shift.role_name || "shift"}`);
    },
    onError: (e) => toast.error(e.message),
  });

  // Admin-only: change a member's role (admin/manager/volunteer/member).
  // Routes through the SECURITY DEFINER RPC so it updates BOTH `users.role`
  // (RLS source of truth) and `members.role` (UI source of truth) atomically.
  const updateRoleMutation = useMutation({
    mutationFn: async ({ email, role }) => {
      const { error } = await supabase.rpc("admin_set_user_role", { p_email: email, p_role: role });
      if (error) throw error;
      return { email, role };
    },
    onSuccess: ({ role }) => {
      queryClient.invalidateQueries({ queryKey: ["event-staff-panel-members"] });
      queryClient.invalidateQueries({ queryKey: ["all-members-detail"] });
      queryClient.invalidateQueries({ queryKey: ["staff-members"] });
      feedback.success();
      toast.success(`Role set to ${role}`);
    },
    onError: (e) => { feedback.error(); toast.error(`Role update failed: ${e.message}`); },
  });

  // Membership tier change — mutation defined just below; this block left intact.

  // Admin-only: change a member's membership tier (online/tdh/marquee/business).
  const updateTierMutation = useMutation({
    mutationFn: async ({ memberId, tier }) => {
      const { error } = await supabase.from("members").update({ membership_tier: tier }).eq("id", memberId);
      if (error) throw error;
      return tier;
    },
    onSuccess: (tier) => {
      queryClient.invalidateQueries({ queryKey: ["event-staff-panel-members"] });
      queryClient.invalidateQueries({ queryKey: ["all-members-detail"] });
      queryClient.invalidateQueries({ queryKey: ["staff-members"] });
      toast.success(`Tier set to ${tier}`);
    },
    onError: (e) => toast.error(`Tier update failed: ${e.message}`),
  });

  if (!canUse) return null;

  // ---- Render -------------------------------------------------------------
  const checkedInCount = checkIns.filter((c) => !c.checked_out_at).length;
  const guestsRemaining = (m) => {
    const limit = GUEST_LIMITS[m?.membership_tier] || 0;
    return Math.max(0, limit - (m?.guests_used_this_year || 0));
  };  const compsRemaining = (m) => {
    const limit = COMP_LIMITS[m?.membership_tier] || 0;
    return Math.max(0, limit - (m?.comps_used_this_year || 0));
  };
  const isStaffSubject = (s) => s.role && s.role !== "member";
  const ticketBuyUrl = event.eventbrite_url || event.humanitix_url || event.ticket_url;

  return (
    <Card className="d216-glass rounded-xl p-4 mt-6 border border-[#3210FC]/30">
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        <ShieldCheck className="w-4 h-4 text-[#727CFF]" />
        <h3 className="text-white font-semibold text-sm">Staff Console</h3>
        <Badge className="ml-auto bg-emerald-500/15 text-emerald-300 border-0 text-xs">
          {checkedInCount} checked in
        </Badge>
      </div>

      {ticketBuyUrl && (
        <div className="flex flex-wrap gap-2 mb-3">
          <a
            href={ticketBuyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#3210FC] hover:bg-[#3210FC]/80 text-white text-xs font-medium"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Buy tickets on {event.eventbrite_id ? "Eventbrite" : event.humanitix_id ? "Humanitix" : "the web"}
          </a>
          <Badge className="bg-white/5 text-white/60 border-0 text-[10px] self-center">
            Auto-syncing
          </Badge>
        </div>
      )}

      {isAdmin(user) && (
        <div className="flex flex-wrap gap-2 mb-3">
          <Button
            size="sm"
            variant="outline"
            className="border-purple-500/40 text-purple-200 hover:bg-purple-500/10 h-8"
            onClick={() => setAdminCompOpen(true)}
          >
            <Gift className="w-3.5 h-3.5 mr-1.5" />
            Issue comp (no sponsor)
          </Button>
          <Badge className="bg-purple-500/10 text-purple-200 border-0 text-[10px] self-center">
            Admin — unlimited
          </Badge>
        </div>
      )}

      <Tabs defaultValue="search" className="w-full">
        <TabsList className="grid grid-cols-3 bg-white/5 mb-3">
          <TabsTrigger value="search">Check In</TabsTrigger>
          <TabsTrigger value="recent">Recent ({checkedInCount})</TabsTrigger>
          <TabsTrigger value="tickets">Tickets ({ticketOrders.length})</TabsTrigger>
        </TabsList>

        {/* SEARCH + CHECK-IN */}
        <TabsContent value="search" className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
            <Input
              placeholder="Search by name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 bg-white/5 border-white/10 text-white"
              autoFocus
            />
          </div>

          {/* Filter chips — same set as Members management */}
          <div className="flex gap-1.5 flex-wrap items-center">
            <span className="text-[10px] uppercase tracking-wider text-white/30 mr-1">Status</span>
            {[
              { key: "all", label: "All" },
              { key: "checked_in", label: `Checked In (${checkedInCount})` },
              { key: "not_yet", label: "Not Yet" },
            ].map((s) => (
              <button
                key={s.key}
                onClick={() => setFilterStatus(s.key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all ${
                  filterStatus === s.key
                    ? "bg-emerald-600 text-white"
                    : "bg-white/[0.04] text-white/50 hover:text-white hover:bg-white/[0.08]"
                }`}
              >
                {s.label}
              </button>
            ))}
            <span className="text-[10px] uppercase tracking-wider text-white/30 ml-2 mr-1">Tier</span>
            {[
              { key: "all", label: "All" },
              { key: "online", label: "Online" },
              { key: "tdh", label: "TDH" },
              { key: "marquee", label: "Marquee" },
              { key: "business", label: "Business" },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setFilterTier(t.key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all ${
                  filterTier === t.key
                    ? "bg-[#3210FC] text-white"
                    : "bg-white/[0.04] text-white/50 hover:text-white hover:bg-white/[0.08]"
                }`}
              >
                {t.label}
              </button>
            ))}
            <span className="text-[10px] uppercase tracking-wider text-white/30 ml-2 mr-1">Role</span>
            {[
              { key: "all", label: "All" },
              { key: "admin", label: "Admin" },
              { key: "manager", label: "Manager" },
              { key: "volunteer", label: "Volunteer" },
              { key: "member", label: "Member" },
            ].map((r) => (
              <button
                key={r.key}
                onClick={() => setFilterRole(r.key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all ${
                  filterRole === r.key
                    ? "bg-amber-600 text-white"
                    : "bg-white/[0.04] text-white/50 hover:text-white hover:bg-white/[0.08]"
                }`}
              >
                {r.label}
              </button>
            ))}
            {(filterStatus !== "all" || filterTier !== "all" || filterRole !== "all") && (
              <button
                onClick={() => { setFilterStatus("all"); setFilterTier("all"); setFilterRole("all"); }}
                className="ml-auto px-2.5 py-1 rounded-lg text-[11px] font-medium text-[#727CFF] hover:text-white"
              >
                Reset
              </button>
            )}
          </div>

          {!searchQuery && filterStatus === "all" && filterTier === "all" && filterRole === "all" && (
            <p className="text-white/40 text-xs px-1">
              Type a name or email — or pick a filter above to browse all attendees.
            </p>
          )}

          {(searchQuery || filterStatus !== "all" || filterTier !== "all" || filterRole !== "all") && filtered.length === 0 && (
            <p className="text-white/50 text-sm px-1">No matches found.</p>
          )}

          <div className="space-y-2 max-h-[28rem] overflow-y-auto">
            {filtered.map((s) => {
              const checkedIn = isCheckedIn(s.email);
              const expanded = expandedEmail === s.email;
              const myAssignments = existingAssignments.filter(
                (a) => (a.volunteer_email || "").toLowerCase() === s.email
              );
              return (
                <div
                  key={s.email}
                  className="rounded-lg bg-white/5 border border-white/5"
                >
                  <div className="flex items-start gap-3 p-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-white text-sm font-medium truncate">{s.name}</span>
                        {s.membership_tier && (
                          <Badge className={`border text-[10px] ${TIER_BADGE_CLASS[String(s.membership_tier).toLowerCase()] || "bg-[#3210FC]/20 text-[#727CFF] border-[#3210FC]/30"}`}>
                            <Crown className="w-3 h-3 mr-1" />
                            {s.membership_tier}
                          </Badge>
                        )}
                        {(() => {
                          const sub = s.email ? subByEmail.get(String(s.email).toLowerCase()) : null;
                          if (!sub) return null;
                          const yearly = String(sub.billing_cycle || "").toLowerCase() === "yearly";
                          return (
                            <Badge className="bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px]">
                              {yearly ? "YEARLY" : "SUB"}
                            </Badge>
                          );
                        })()}
                        {isStaffSubject(s) && (
                          <Badge className={`border text-[10px] ${ROLE_BADGE_CLASS[String(s.role).toLowerCase()] || "bg-amber-500/20 text-amber-300 border-amber-500/30"}`}>
                            <Star className="w-3 h-3 mr-1" />
                            {s.role}
                          </Badge>
                        )}
                        {s.rsvp_status === "going" && s.rsvp_source !== "eventbrite" && s.rsvp_source !== "humanitix" && (
                          <Badge className="bg-emerald-500/20 text-emerald-300 border-0 text-[10px]">RSVP</Badge>
                        )}
                        {s.kind === "ticket_holder" && (
                          <Badge className="bg-orange-500/20 text-orange-300 border-0 text-[10px]">
                            <Ticket className="w-3 h-3 mr-1" />
                            {s.ticket_source === "humanitix" ? "Humanitix" : "Eventbrite"}
                            {s.guest_count > 0 ? ` +${s.guest_count}` : ""}
                          </Badge>
                        )}
                        {checkedIn && (
                          <Badge className="bg-emerald-600 text-white border-0 text-[10px]">
                            <CheckCircle2 className="w-3 h-3 mr-1" /> Signed in
                          </Badge>
                        )}
                      </div>
                      <p className="text-white/50 text-xs truncate flex items-center gap-1 mt-0.5">
                        <Mail className="w-3 h-3" /> {s.email}
                      </p>
                      {(s.ticket_type || s.amount_paid != null || s.phone) && (
                        <div className="flex flex-wrap gap-3 text-[10px] text-white/60 mt-1">
                          {s.ticket_type && (
                            <span><Ticket className="w-3 h-3 inline mr-0.5" /> {s.ticket_type}</span>
                          )}
                          {s.amount_paid != null && Number(s.amount_paid) > 0 && (
                            <span className="text-emerald-300/80">${Number(s.amount_paid).toFixed(2)}</span>
                          )}
                          {s.phone && (
                            <a href={`tel:${s.phone}`} className="text-sky-300/80 hover:text-sky-300" onClick={(e) => e.stopPropagation()}>
                              <Phone className="w-3 h-3 inline mr-0.5" /> {s.phone}
                            </a>
                          )}
                        </div>
                      )}
                      {s.member_id && (
                        <div className="flex flex-wrap gap-3 text-[10px] text-white/50 mt-1">
                          <span><Gift className="w-3 h-3 inline mr-0.5" /> {guestsRemaining(s)} guest{guestsRemaining(s) === 1 ? "" : "s"} left</span>
                          <span><Ticket className="w-3 h-3 inline mr-0.5" /> {compsRemaining(s)} comp{compsRemaining(s) === 1 ? "" : "s"} left</span>
                        </div>
                      )}
                      {myAssignments.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {myAssignments.map((a) => (
                            <Badge key={a.id} className="bg-sky-500/20 text-sky-300 border-0 text-[10px]">
                              <ClipboardList className="w-3 h-3 mr-1" />
                              {a.role_name}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col gap-1 items-stretch">
                      {checkedIn ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-amber-400 hover:bg-amber-500/10 h-8"
                          onClick={() => {
                            if (window.confirm(`Undo check-in for ${s.name}?`)) {
                              undoCheckInMutation.mutate({ type: "member", email: s.email });
                            }
                          }}
                        >
                          <Undo2 className="w-3 h-3 mr-1" /> Un-check in
                        </Button>
                      ) : (
                        <div className="flex gap-1">
                          {s.member_id && (
                            <Popover>
                              <PopoverTrigger asChild>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-8 w-8 p-0 border-[#3210FC]/40 bg-[#3210FC]/10 hover:bg-[#3210FC]/20 text-[#727CFF]"
                                  title="Add guest or comp"
                                >
                                  <Plus className="w-4 h-4" />
                                </Button>
                              </PopoverTrigger>
                              <PopoverContent
                                align="end"
                                className="w-56 p-1 bg-[#0f0a2e] border-white/10"
                              >
                                <button
                                  type="button"
                                  disabled={!isAdmin(user) && guestsRemaining(s) <= 0}
                                  onClick={() => {
                                    setGuestPromptMember(s);
                                    setGuestPromptOpen(true);
                                  }}
                                  className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm text-left text-[#cdd2ff] hover:bg-[#3210FC]/15 disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  <UserPlus className="w-4 h-4" />
                                  <span className="flex-1">Add guest</span>
                                  <span className="text-[10px] text-white/40">
                                    {isAdmin(user) ? "admin" : `${guestsRemaining(s)} left`}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  disabled={!isAdmin(user) && compsRemaining(s) <= 0}
                                  onClick={() => {
                                    setCompPromptMember(s);
                                    setCompPromptOpen(true);
                                  }}
                                  className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm text-left text-purple-200 hover:bg-purple-500/15 disabled:opacity-40 disabled:cursor-not-allowed"
                                >
                                  <Gift className="w-4 h-4" />
                                  <span className="flex-1">Add comp</span>
                                  <span className="text-[10px] text-white/40">
                                    {isAdmin(user) ? "admin" : `${compsRemaining(s)} left`}
                                  </span>
                                </button>
                              </PopoverContent>
                            </Popover>
                          )}
                          <Button
                            size="sm"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white h-8"
                            onClick={() => checkInMutation.mutate(s)}
                            disabled={checkInMutation.isPending}
                          >
                            <CheckCircle2 className="w-3 h-3 mr-1" /> Sign in
                          </Button>
                        </div>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-white/50 hover:text-white h-7 text-[11px]"
                        onClick={() => setExpandedEmail(expanded ? null : s.email)}
                      >
                        {expanded ? <ChevronUp className="w-3 h-3 mr-1" /> : <ChevronDown className="w-3 h-3 mr-1" />}
                        {expanded ? "Less" : "More"}
                      </Button>
                    </div>
                  </div>

                  {expanded && (
                    <div className="px-3 pb-3 pt-0 space-y-2 border-t border-white/5">
                      <div className="flex flex-wrap gap-2 pt-2">
                        {hasRole(user, "volunteer") && volunteerShifts.length > 0 && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-sky-300 hover:bg-sky-500/10 h-8"
                            onClick={() => {
                              setTaskPromptSubject(s);
                              setTaskShiftId("");
                              setTaskPromptOpen(true);
                            }}
                          >
                            <ClipboardList className="w-3 h-3 mr-1" /> Assign task
                          </Button>
                        )}
                        {s.member_id && hasRole(user, "admin") && (
                          <Link
                            to={createPageUrl(`StaffPeople?focus=${encodeURIComponent(s.email)}`)}
                            className="inline-flex items-center gap-1 px-2 h-8 rounded-md text-[#727CFF] hover:bg-[#3210FC]/10 text-xs"
                          >
                            <Pencil className="w-3 h-3" /> Edit details
                          </Link>
                        )}
                        {s.member_id && (
                          <Link
                            to={createPageUrl(`MemberProfile?id=${s.member_id}`)}
                            className="inline-flex items-center gap-1 px-2 h-8 rounded-md text-white/70 hover:bg-white/5 text-xs"
                          >
                            <ExternalLink className="w-3 h-3" /> Profile
                          </Link>
                        )}
                        {hasRole(user, "admin") && (
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] text-white/40">Role</span>
                            <Select
                              value={s.role || "member"}
                              onValueChange={(role) => updateRoleMutation.mutate({ email: s.email, role })}
                            >
                              <SelectTrigger className="h-8 w-[110px] text-xs bg-white/5 border-white/10">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="member">Member</SelectItem>
                                <SelectItem value="volunteer">Volunteer</SelectItem>
                                <SelectItem value="manager">Manager</SelectItem>
                                <SelectItem value="admin">Admin</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                        {hasRole(user, "admin") && s.member_id && (
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] text-white/40">Tier</span>
                            <Select
                              value={s.membership_tier || "online"}
                              onValueChange={(tier) => updateTierMutation.mutate({ memberId: s.member_id, tier })}
                            >
                              <SelectTrigger className="h-8 w-[110px] text-xs bg-white/5 border-white/10">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="online">Online</SelectItem>
                                <SelectItem value="tdh">TDH</SelectItem>
                                <SelectItem value="marquee">Marquee</SelectItem>
                                <SelectItem value="business">Business</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                      </div>
                      {s.phone && (
                        <p className="text-white/50 text-[11px] flex items-center gap-1">
                          <Phone className="w-3 h-3" /> {s.phone}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </TabsContent>

        {/* RECENT CHECK-INS — unified list of members + guests + comps with explicit undo */}
        <TabsContent value="recent" className="space-y-2 max-h-[28rem] overflow-y-auto">
          {(() => {
            // Synthesize a unified, time-sorted feed.
            const memberRows = checkIns
              .filter((c) => !c.checked_out_at && !(c.user_email || "").startsWith("comp+"))
              .map((c) => ({
                kind: "member",
                id: `m-${c.id}`,
                name: c.user_name || c.user_email,
                sub: `${c.check_in_method || "manual"}${c.is_vip ? " · VIP" : ""}`,
                time: c.check_in_time,
                onUndo: () => undoCheckInMutation.mutate({
                  type: "member",
                  email: (c.user_email || "").toLowerCase(),
                }),
              }));

            const guestRows = guestEntries
              .filter((g) => g.status === "checked_in")
              .map((g) => {
                const owner = members.find(
                  (m) => (m.email || m.created_by || "").toLowerCase() === (g.member_email || "").toLowerCase()
                );
                return {
                  kind: "guest",
                  id: `g-${g.id}`,
                  name: g.guest_name,
                  sub: `Guest of ${g.member_name || g.member_email}`,
                  time: g.check_in_time,
                  onUndo: () => undoCheckInMutation.mutate({
                    type: "guest",
                    guestId: g.id,
                    memberId: owner?.id,
                  }),
                };
              });

            const compRows = compsList
              .filter((c) => c.status === "checked_in")
              .map((c) => {
                // Try to find originating member from notes "Comp of <name>" + matching email_check_in row.
                const checkIn = checkIns.find(
                  (ci) => (ci.user_email || "").startsWith("comp+") && ci.user_name === c.name
                );
                let memberId = null;
                let memberEmailMarker = checkIn?.user_email;
                if (checkIn) {
                  const ownerEmail = checkIn.user_email.replace(/^comp\+/, "").replace(/\+\d+@d216\.local$/, "");
                  const owner = members.find(
                    (m) => (m.email || m.created_by || "").toLowerCase() === ownerEmail.toLowerCase()
                  );
                  memberId = owner?.id || null;
                }
                return {
                  kind: "comp",
                  id: `c-${c.id}`,
                  name: c.name,
                  sub: `Comp · ${c.role || "VIP"}${c.approved_by ? ` · by ${c.approved_by}` : ""}`,
                  time: c.check_in_time,
                  onUndo: () => undoCheckInMutation.mutate({
                    type: "comp",
                    compId: c.id,
                    memberId,
                    checkInId: checkIn?.id,
                    compEmailMarker: memberEmailMarker,
                  }),
                };
              });

            const all = [...memberRows, ...guestRows, ...compRows].sort(
              (a, b) => new Date(b.time || 0) - new Date(a.time || 0)
            );

            if (all.length === 0) {
              return <p className="text-white/50 text-sm">No check-ins yet for this event.</p>;
            }

            return all.map((row) => (
              <div key={row.id} className="flex items-center gap-3 p-2 rounded-lg bg-white/5">
                {row.kind === "comp" ? (
                  <Gift className="w-4 h-4 text-purple-300" />
                ) : row.kind === "guest" ? (
                  <UserPlus className="w-4 h-4 text-[#727CFF]" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-white text-sm truncate">{row.name}</p>
                  <p className="text-white/40 text-xs truncate">
                    {row.time && format(new Date(row.time), "h:mm a")} · {row.sub}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-amber-400 hover:bg-amber-500/10 h-8"
                  onClick={() => {
                    if (window.confirm(`Undo check-in for ${row.name}?`)) row.onUndo();
                  }}
                  disabled={undoCheckInMutation.isPending}
                >
                  <Undo2 className="w-3 h-3 mr-1" /> Undo check-in
                </Button>
              </div>
            ));
          })()}
        </TabsContent>

        {/* TICKET ORDERS */}
        <TabsContent value="tickets" className="space-y-2 max-h-80 overflow-y-auto">
          {!event.eventbrite_id && !event.humanitix_id && (
            <p className="text-white/50 text-sm">No external ticket integration linked to this event.</p>
          )}
          {(event.eventbrite_id || event.humanitix_id) && ticketOrders.length === 0 && (
            <p className="text-white/50 text-sm">
              No ticket orders synced yet. Run a sync from Staff → Sync.
            </p>
          )}
          {ticketOrders.map((o) => {
            const email = (o.user_email || "").toLowerCase();
            const checkedIn = isCheckedIn(email);
            return (
              <div key={o.id} className="flex items-center gap-3 p-2 rounded-lg bg-white/5">
                <Ticket className={`w-4 h-4 ${o.source === "humanitix" ? "text-green-400" : "text-orange-400"}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-white text-sm truncate">{o.user_name || o.user_email}</p>
                  <p className="text-white/40 text-xs">
                    {o.source}
                    {o.ticket_type ? ` · ${o.ticket_type}` : ""}
                    {Number(o.amount_paid) > 0 ? ` · $${Number(o.amount_paid).toFixed(2)}` : ""}
                    {o.check_in_code ? ` · ${o.check_in_code}` : ""}
                    {o.guest_count > 0 ? ` · +${o.guest_count} guests` : ""}
                  </p>
                  {(o.phone || o.barcode || o.external_id) && (
                    <p className="text-white/30 text-[10px] truncate flex items-center gap-2 mt-0.5">
                      {o.phone && (
                        <a href={`tel:${o.phone}`} className="text-sky-300/80 hover:text-sky-300" onClick={(e) => e.stopPropagation()}>
                          <Phone className="w-3 h-3 inline mr-0.5" />{o.phone}
                        </a>
                      )}
                      {o.external_id && <span className="font-mono">#{o.external_id}</span>}
                      {o.barcode && <span className="font-mono truncate">⛌ {String(o.barcode).slice(-8)}</span>}
                    </p>
                  )}
                </div>
                {checkedIn ? (
                  <Badge className="bg-emerald-500/20 text-emerald-300 border-0 text-xs">In</Badge>
                ) : (
                  <Button
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white h-7"
                    onClick={() => checkInMutation.mutate({
                      email,
                      name: o.user_name || email,
                      ticket_source: o.source,
                    })}
                  >
                    Check in
                  </Button>
                )}
              </div>
            );
          })}
        </TabsContent>
      </Tabs>

      {/* Guest prompt */}
      <Dialog open={guestPromptOpen} onOpenChange={setGuestPromptOpen}>
        <DialogContent className="bg-[#0f0a2e] border-white/10">
          <DialogHeader>
            <DialogTitle className="text-white">
              Add guest for {guestPromptMember?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-xs text-white/50">
              {guestPromptMember && (
                isAdmin(user)
                  ? `Admin override — unlimited guest passes. Member is at ${guestPromptMember.guests_used_this_year || 0}/${GUEST_LIMITS[guestPromptMember.membership_tier] || 0} for the year.`
                  : `${guestsRemaining(guestPromptMember)} of ${GUEST_LIMITS[guestPromptMember.membership_tier] || 0} ${guestPromptMember.membership_tier} guest passes remaining this year.`
              )}
            </p>
            <Input
              placeholder="Guest name"
              value={guestNameDraft}
              onChange={(e) => setGuestNameDraft(e.target.value)}
              className="bg-white/5 border-white/10 text-white"
              autoFocus
            />
            <div className="flex gap-2 justify-end">
              <Button variant="ghost" onClick={() => setGuestPromptOpen(false)}>Cancel</Button>
              <Button
                onClick={() => addGuestMutation.mutate({
                  member: guestPromptMember,
                  guestName: guestNameDraft.trim(),
                })}
                disabled={!guestNameDraft.trim() || addGuestMutation.isPending}
                className="bg-[#3210FC] text-white"
              >
                Check in guest
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Comp prompt */}
      <Dialog open={compPromptOpen} onOpenChange={setCompPromptOpen}>
        <DialogContent className="bg-[#0f0a2e] border-white/10">
          <DialogHeader>
            <DialogTitle className="text-white">
              Add comp for {compPromptMember?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-xs text-white/50">
              {compPromptMember && (
                isAdmin(user)
                  ? `Admin override — unlimited comps. Member is at ${compPromptMember.comps_used_this_year || 0}/${COMP_LIMITS[compPromptMember.membership_tier] || 0} for the year.`
                  : `${compsRemaining(compPromptMember)} of ${COMP_LIMITS[compPromptMember.membership_tier] || 0} ${compPromptMember.membership_tier} comps remaining this year.`
              )}
            </p>
            <Input
              placeholder="Comp recipient name"
              value={compNameDraft}
              onChange={(e) => setCompNameDraft(e.target.value)}
              className="bg-white/5 border-white/10 text-white"
              autoFocus
            />
            <Input
              placeholder="Reason / role (e.g. VIP, press, partner)"
              value={compReasonDraft}
              onChange={(e) => setCompReasonDraft(e.target.value)}
              className="bg-white/5 border-white/10 text-white"
            />
            <div className="flex gap-2 justify-end">
              <Button variant="ghost" onClick={() => setCompPromptOpen(false)}>Cancel</Button>
              <Button
                onClick={() => addCompMutation.mutate({
                  member: compPromptMember,
                  compName: compNameDraft.trim(),
                  reason: compReasonDraft.trim() || "VIP",
                })}
                disabled={!compNameDraft.trim() || addCompMutation.isPending}
                className="bg-purple-600 hover:bg-purple-700 text-white"
              >
                Check in comp
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Admin standalone comp prompt */}
      <Dialog open={adminCompOpen} onOpenChange={setAdminCompOpen}>
        <DialogContent className="bg-[#0f0a2e] border-white/10">
          <DialogHeader>
            <DialogTitle className="text-white">Issue comp (admin)</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-xs text-white/50">
              No sponsoring member — comp is logged against you ({user?.email}). Member counters are not affected.
            </p>
            <Input
              placeholder="Recipient name"
              value={adminCompName}
              onChange={(e) => setAdminCompName(e.target.value)}
              className="bg-white/5 border-white/10 text-white"
              autoFocus
            />
            <Input
              placeholder="Recipient email (optional)"
              type="email"
              value={adminCompEmail}
              onChange={(e) => setAdminCompEmail(e.target.value)}
              className="bg-white/5 border-white/10 text-white"
            />
            <Input
              placeholder="Reason / role (e.g. VIP, press, partner)"
              value={adminCompReason}
              onChange={(e) => setAdminCompReason(e.target.value)}
              className="bg-white/5 border-white/10 text-white"
            />
            <div className="flex gap-2 justify-end">
              <Button variant="ghost" onClick={() => setAdminCompOpen(false)}>Cancel</Button>
              <Button
                onClick={() => issueAdminCompMutation.mutate({
                  name: adminCompName,
                  email: adminCompEmail,
                  reason: adminCompReason.trim() || "VIP",
                })}
                disabled={!adminCompName.trim() || issueAdminCompMutation.isPending}
                className="bg-purple-600 hover:bg-purple-700 text-white"
              >
                Check in comp
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Task assignment prompt */}
      <Dialog open={taskPromptOpen} onOpenChange={setTaskPromptOpen}>
        <DialogContent className="bg-[#0f0a2e] border-white/10">
          <DialogHeader>
            <DialogTitle className="text-white">
              Assign task to {taskPromptSubject?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {volunteerShifts.length === 0 ? (
              <p className="text-sm text-white/60">
                No volunteer shifts have been created for this event yet.{" "}
                <Link
                  to={createPageUrl("StaffVolunteerManagement")}
                  className="text-[#727CFF] underline"
                >
                  Create one
                </Link>{" "}
                first.
              </p>
            ) : (
              <Select value={taskShiftId} onValueChange={setTaskShiftId}>
                <SelectTrigger className="bg-white/5 border-white/10 text-white">
                  <SelectValue placeholder="Pick a role / shift" />
                </SelectTrigger>
                <SelectContent>
                  {volunteerShifts.map((s) => {
                    const remaining = (s.positions_available || 0) - (s.positions_filled || 0);
                    return (
                      <SelectItem key={s.id} value={s.id} disabled={remaining <= 0}>
                        {s.role_name || "Volunteer"}
                        {s.start_time ? ` · ${format(new Date(s.start_time), "h:mm a")}` : ""}
                        {` · ${remaining} open`}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            )}
            <div className="flex gap-2 justify-end">
              <Button variant="ghost" onClick={() => setTaskPromptOpen(false)}>Cancel</Button>
              <Button
                onClick={() => assignTaskMutation.mutate({
                  subject: taskPromptSubject,
                  shiftId: taskShiftId,
                })}
                disabled={!taskShiftId || assignTaskMutation.isPending}
                className="bg-sky-600 hover:bg-sky-700 text-white"
              >
                Assign
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

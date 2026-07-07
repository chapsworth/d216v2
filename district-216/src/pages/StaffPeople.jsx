import React, { useState, useMemo } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { hasRole, isAdmin, ASSIGNABLE_ROLES, getRoleLabel, getRoleBadgeColor } from "@/lib/roles";
import {
  Search, RefreshCw, Gift, CheckCircle, Loader2, User, Plus, Edit, Trash2,
  UserPlus, QrCode, Ticket, Undo2, Send, ArrowDownAZ,
  Phone, MessageSquare, Smartphone, Check, ClipboardList, Calendar, Clock,
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { format } from "date-fns";
import { useTonightEvent } from "@/hooks/useTonightEvent";
import { GUEST_LIMITS } from "@/lib/membership";
import StaffTasks from "./StaffTasks";
import { recordSignIn, removeSignIn } from "@/lib/signIns";

// ── Constants ──────────────────────────────────────────────────────────────

const SMS_TEMPLATES = [
  { label: "Event tonight reminder", body: "Hi! Just a reminder about our event tonight at District 216. We can't wait to see you there!" },
  { label: "Thank you for attending", body: "Thank you so much for joining us at District 216! It was wonderful having you in the space." },
  { label: "Volunteer check-in", body: "Hey! Just checking in about your volunteer shift tonight. Any questions or concerns? We really appreciate you!" },
  { label: "Welcome to D216", body: "Welcome to District 216! We're so excited to have you as part of our community. Let us know if you have any questions." },
  { label: "Membership renewal", body: "Hi! Your District 216 membership is coming up for renewal. Reply or visit district216.com to renew. Thank you!" },
];

const ROLE_LEVEL = { admin: 3, manager: 2, volunteer: 1, member: 0 };
const ROLE_DESCRIPTIONS = {
  admin: "Full access — billing, sync, plans, all settings",
  manager: "Event management, member oversight, staff ops",
  volunteer: "Check-in, tonight's list, checklists",
  member: "Standard membership access",
};
const ROLE_ORDER = ["admin", "manager", "volunteer", "member"];

const tierColors = { online: "bg-green-500", tdh: "bg-blue-500", marquee: "bg-purple-500", business: "bg-orange-500" };
const tierLabels = { online: "Online", tdh: "The District House", marquee: "Marquee", business: "Business" };

// ── Main component ─────────────────────────────────────────────────────────

export default function StaffPeople() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Tab
  const [activeTab, setActiveTab] = useState("members");

  // Search/filter/sort (shared between Members and Volunteers tabs)
  const [searchQuery, setSearchQuery] = useState("");
  const [filterTier, setFilterTier] = useState("all");
  const [filterRole, setFilterRole] = useState("all");
  const [filterActivity, setFilterActivity] = useState("all");
  const [sortBy, setSortBy] = useState("last_check_in");

  // Sync state
  const [syncingWP, setSyncingWP] = useState(false);

  // Member create/edit dialog
  const [showMemberDialog, setShowMemberDialog] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [memberForm, setMemberForm] = useState({
    membership_tier: "online", bio: "", interests: "", joined_date: new Date().toISOString().split("T")[0],
  });

  // Guest / Comp dialogs
  const [showGuestDialog, setShowGuestDialog] = useState(false);
  const [showCompDialog, setShowCompDialog] = useState(false);
  const [selectedMember, setSelectedMember] = useState(null);
  const [guestForm, setGuestForm] = useState({ guest_name: "", notes: "" });
  const [compForm, setCompForm] = useState({ name: "", role: "VIP", notes: "" });

  // Bulk actions
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [bulkMessageOpen, setBulkMessageOpen] = useState(false);
  const [bulkSubject, setBulkSubject] = useState("");
  const [bulkBody, setBulkBody] = useState("");

  // Multi-role modal
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [roleModalMember, setRoleModalMember] = useState(null);

  // SMS template picker
  const [showSmsModal, setShowSmsModal] = useState(false);
  const [smsTarget, setSmsTarget] = useState(null);

  // Quick task assignment
  const [showQuickTask, setShowQuickTask] = useState(false);
  const [quickTaskMember, setQuickTaskMember] = useState(null);

  // Shift assignment from member card
  const [showShiftAssign, setShowShiftAssign] = useState(false);
  const [shiftAssignMember, setShiftAssignMember] = useState(null);

  const { user } = useAuth();

  // ── Queries ──────────────────────────────────────────────────────────────

  const { data: members = [], isLoading } = useQuery({
    queryKey: ["all-members"],
    queryFn: async () => {
      const { data } = await supabase.from("members").select("*").order("created_date", { ascending: false }).limit(500);
      return data || [];
    },
    enabled: !!user,
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ["all-users"],
    queryFn: async () => {
      const { data } = await supabase.from("users").select("*");
      return data || [];
    },
    enabled: !!user,
  });

  const { data: tonightEvent } = useTonightEvent();

  const { data: engagementRows = [] } = useQuery({
    queryKey: ["member-engagement-all"],
    queryFn: async () => {
      const { data, error } = await supabase.from("member_engagement").select("member_id, last_check_in, lifetime_check_ins");
      if (error) return [];
      return data || [];
    },
    enabled: !!user,
  });
  const engagementMap = useMemo(() => {
    const m = {};
    engagementRows.forEach((r) => { m[r.member_id] = r; });
    return m;
  }, [engagementRows]);

  const { data: eventCheckIns = [] } = useQuery({
    queryKey: ["event-check-ins", tonightEvent?.id],
    queryFn: async () => {
      const { data } = await supabase.from("event_check_ins").select("*").eq("event_id", tonightEvent.id);
      return data || [];
    },
    enabled: !!tonightEvent,
  });

  const { data: activeSubs = [] } = useQuery({
    queryKey: ["member-subscriptions"],
    queryFn: async () => {
      const { data } = await supabase.from("subscriptions").select("user_email, billing_cycle, status").eq("status", "active");
      return data || [];
    },
    staleTime: 60_000,
  });
  const subByEmail = useMemo(() => {
    const m = new Map();
    activeSubs.forEach((s) => { if (s.user_email) m.set(s.user_email.toLowerCase(), s); });
    return m;
  }, [activeSubs]);

  // Events for quick task assignment
  const { data: taskEvents = [] } = useQuery({
    queryKey: ["staff-people-task-events"],
    queryFn: async () => {
      const { data } = await supabase.from("events").select("id, title, date")
        .gte("date", new Date(Date.now() - 14 * 86400_000).toISOString())
        .order("date", { ascending: true }).limit(60);
      return data || [];
    },
    enabled: !!user,
  });

  const { data: upcomingShifts = [] } = useQuery({
    queryKey: ["staff-people-upcoming-shifts"],
    queryFn: async () => {
      const { data } = await supabase.from("volunteer_shifts")
        .select("id, shift_name, start_time, end_time, positions_available, positions_filled, event_id")
        .gte("start_time", new Date(Date.now() - 86400_000).toISOString())
        .order("start_time", { ascending: true })
        .limit(30);
      return data || [];
    },
    enabled: !!user,
  });

  // ── Mutations ─────────────────────────────────────────────────────────────

  const addGuestMutation = useMutation({
    mutationFn: async ({ member, guestData }) => {
      const { error: rpcErr } = await supabase.rpc("increment_guests_used", { p_member_id: member.id, p_force: isAdmin(user) });
      if (rpcErr) throw new Error(rpcErr.message);
      const { error: insertErr } = await supabase.from("guest_entries").insert({
        event_id: tonightEvent.id,
        member_email: member.email,
        member_name: member.full_name || member.name || member.email,
        guest_name: guestData.guest_name,
        notes: guestData.notes,
      });
      if (insertErr) {
        await supabase.rpc("decrement_guests_used", { p_member_id: member.id });
        throw insertErr;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["all-members"] });
      queryClient.invalidateQueries({ queryKey: ["tonight-guests"] });
      setShowGuestDialog(false);
      setGuestForm({ guest_name: "", notes: "" });
      toast.success("Guest added successfully");
    },
    onError: (e) => toast.error(e.message),
  });

  const bulkMessageMutation = useMutation({
    mutationFn: async ({ recipients, subject, message }) => {
      const real = recipients.filter((e) => e && !e.endsWith("@d216.local") && !e.startsWith("guest+") && !e.startsWith("comp+"));
      if (real.length === 0) throw new Error("No valid recipients (synthetic guest+/comp+ emails skipped).");
      await supabase.from("notifications").insert(real.map((email) => ({
        user_email: email, title: subject, message, type: "message", channel: "email",
      })));
      for (const email of real) {
        try {
          await supabase.functions.invoke("send-email", {
            body: { type: "direct_message", data: { recipient_email: email, user_name: email, subject, message, from_name: user?.full_name || "District 216" } },
          });
        } catch (e) { console.warn("bulk email failed for", email, e); }
      }
      return real.length;
    },
    onSuccess: (count) => {
      toast.success(`Sent to ${count} member${count === 1 ? "" : "s"}`);
      setBulkMessageOpen(false);
      setBulkSubject("");
      setBulkBody("");
      setSelectedIds(new Set());
    },
    onError: (e) => toast.error(`Bulk send failed: ${e.message}`),
  });

  const bulkSetTierMutation = useMutation({
    mutationFn: async ({ ids, tier }) => {
      const { error } = await supabase.from("members").update({ membership_tier: tier }).in("id", ids);
      if (error) throw error;
      return ids.length;
    },
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: ["all-members"] });
      toast.success(`Updated ${count} member${count === 1 ? "" : "s"}`);
      setSelectedIds(new Set());
    },
    onError: (e) => toast.error(`Bulk tier update failed: ${e.message}`),
  });

  const addCompMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from("comps").insert({ ...data, event_id: tonightEvent.id, status: "pending" }).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tonight-comps"] });
      setShowCompDialog(false);
      setCompForm({ name: "", role: "VIP", notes: "" });
      toast.success("Comp added successfully");
    },
    onError: (e) => toast.error(`Failed to add comp: ${e.message}`),
  });

  const checkInMemberMutation = useMutation({
    mutationFn: async (member) => {
      const email = (member.email || member.created_by || "").toLowerCase();
      const name = member.full_name || member.name || email;
      if (!email) throw new Error("Member has no email on file");
      if (!tonightEvent?.id) throw new Error("No event flagged for tonight");
      const { data: existing } = await supabase.from("event_check_ins").select("id").eq("event_id", tonightEvent.id).eq("user_email", email).is("checked_out_at", null).limit(1);
      if (existing && existing.length > 0) return existing[0];
      const { data, error } = await supabase.from("event_check_ins").insert({
        event_id: tonightEvent.id, user_email: email, user_name: name,
        check_in_time: new Date().toISOString(), check_in_method: "manual",
      }).select().single();
      if (error) throw error;
      recordSignIn(supabase, {
        eventId: tonightEvent.id,
        memberId: member.id,
        name,
        email,
        signInType: "member",
        source: "staff",
        checkedInBy: user?.id,
      });
      return data;
    },
    onSuccess: (_data, member) => {
      queryClient.invalidateQueries({ queryKey: ["event-check-ins"] });
      queryClient.invalidateQueries({ queryKey: ["event-check-ins-detail"] });
      queryClient.invalidateQueries({ queryKey: ["tonight-check-ins"] });
      toast.success("Member checked in");
      const email = (member.email || member.created_by || "").toLowerCase();
      const name = member.full_name || member.name || email;
      if (email && tonightEvent?.id) {
        supabase.functions.invoke("send-email", {
          body: { type: "check_in_confirmation", data: { recipient_email: email, user_name: name, event_title: tonightEvent.title, check_in_time: new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }), app_url: typeof window !== "undefined" ? window.location.origin : "" } },
        }).catch((err) => console.error("Check-in email failed:", err));
      }
    },
    onError: (e) => toast.error(`Check-in failed: ${e.message}`),
  });

  const undoCheckInMutation = useMutation({
    mutationFn: async (member) => {
      const email = (member.email || member.created_by || "").toLowerCase();
      if (!email || !tonightEvent?.id) throw new Error("Cannot undo — missing event or email");
      const { error } = await supabase.from("event_check_ins").delete().eq("event_id", tonightEvent.id).eq("user_email", email);
      if (error) throw error;
      removeSignIn(supabase, { eventId: tonightEvent.id, email, signInType: "member" });
      return member.full_name || member.name || email;
    },
    onSuccess: (name) => {
      queryClient.invalidateQueries({ queryKey: ["event-check-ins"] });
      queryClient.invalidateQueries({ queryKey: ["event-check-ins-detail"] });
      queryClient.invalidateQueries({ queryKey: ["tonight-check-ins"] });
      toast.success(`${name} marked not in`);
    },
    onError: (e) => toast.error(`Undo failed: ${e.message}`),
  });

  const syncWooCommerceMutation = useMutation({
    mutationFn: async () => {
      const { data: response, error } = await supabase.functions.invoke("sync-wordpress", { body: {} });
      if (error) throw error;
      if (response?.error) throw new Error(response.error);
      return response;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["all-members"] });
      queryClient.invalidateQueries({ queryKey: ["all-users"] });
      setSyncingWP(false);
      toast.success(data.message || "WooCommerce sync completed!");
    },
    onError: (e) => { setSyncingWP(false); toast.error(`WooCommerce sync failed: ${e.message}`); },
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ email, role }) => {
      if (!email) throw new Error("Member has no email");
      const { error } = await supabase.rpc("admin_set_user_role", { p_email: email, p_role: role });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["all-members"] });
      queryClient.invalidateQueries({ queryKey: ["all-users"] });
      setShowRoleModal(false);
      toast.success("Role updated successfully");
    },
    onError: (e) => toast.error(`Failed to update role: ${e.message}`),
  });

  const createMemberMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from("members").insert({
        ...data, interests: data.interests ? data.interests.split(",").map((s) => s.trim()).filter(Boolean) : [],
      }).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["all-members"] });
      setShowMemberDialog(false);
      resetMemberForm();
      toast.success("Member created successfully");
    },
    onError: (e) => toast.error(`Failed to create member: ${e.message}`),
  });

  const updateMemberMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const { data: result, error } = await supabase.from("members").update({
        ...data, interests: data.interests ? data.interests.split(",").map((s) => s.trim()).filter(Boolean) : [],
      }).eq("id", id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["all-members"] });
      setEditingMember(null);
      setShowMemberDialog(false);
      resetMemberForm();
      toast.success("Member updated successfully");
    },
    onError: (e) => toast.error(`Failed to update member: ${e.message}`),
  });

  const deleteMemberMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from("members").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["all-members"] });
      toast.success("Member deleted");
    },
    onError: (e) => toast.error(`Failed to delete member: ${e.message}`),
  });

  const quickTaskMutation = useMutation({
    mutationFn: async (data) => {
      const { data: row, error } = await supabase.from("event_checklist_tasks").insert({ ...data, is_completed: false, completed: false }).select().single();
      if (error) throw error;
      return row;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["all-staff-tasks"] });
      setShowQuickTask(false);
      setQuickTaskMember(null);
      toast.success("Task created and assigned");
    },
    onError: (e) => toast.error(`Task creation failed: ${e.message}`),
  });

  const shiftAssignMutation = useMutation({
    mutationFn: async ({ member, shift }) => {
      const { error } = await supabase.from("volunteer_assignments").insert({
        event_id: shift.event_id,
        shift_id: shift.id,
        volunteer_email: member.email,
        volunteer_name: member.full_name,
        status: "pending",
        role_name: shift.shift_name || "Volunteer",
      });
      if (error) throw error;
      await supabase.from("volunteer_shifts").update({
        positions_filled: Math.min((shift.positions_filled || 0) + 1, shift.positions_available)
      }).eq("id", shift.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff-people-upcoming-shifts"] });
      setShowShiftAssign(false);
      setShiftAssignMember(null);
      toast.success("Assigned to shift");
    },
    onError: (e) => toast.error(`Shift assignment failed: ${e.message}`),
  });

  // ── Handlers ──────────────────────────────────────────────────────────────

  const resetMemberForm = () => {
    setMemberForm({ membership_tier: "online", bio: "", interests: "", joined_date: new Date().toISOString().split("T")[0] });
  };

  const openEditMember = (member) => {
    setEditingMember(member);
    setMemberForm({
      membership_tier: member.membership_tier || "online",
      bio: member.bio || "",
      interests: member.interests?.join(", ") || "",
      joined_date: member.joined_date || "",
    });
    setShowMemberDialog(true);
  };

  const handleSaveMember = () => {
    if (editingMember) {
      updateMemberMutation.mutate({ id: editingMember.id, data: memberForm });
    } else {
      createMemberMutation.mutate(memberForm);
    }
  };

  const handleSyncWooCommerce = () => {
    setSyncingWP(true);
    syncWooCommerceMutation.mutate();
  };

  const handleAddFromContacts = async () => {
    // TODO: Wire to native bridge on iOS/Android for full contacts integration (navigator.contacts is mobile-only).
    if ("contacts" in navigator && "ContactsManager" in window) {
      try {
        const contacts = await navigator.contacts.select(["name", "email", "tel"], { multiple: false });
        if (!contacts || contacts.length === 0) return;
        const c = contacts[0];
        const email = (c.email?.[0] || "").toLowerCase();
        const phone = c.tel?.[0] || "";
        const name = c.name?.[0] || "";
        const match = enrichedMembers.find((m) =>
          (email && (m.email || "").toLowerCase() === email) ||
          (phone && m.phone && m.phone.replace(/\D/g, "") === phone.replace(/\D/g, ""))
        );
        if (match) {
          toast.success(`Matched existing member: ${match.full_name}`);
          navigate(createPageUrl("MemberProfile") + "?id=" + match.id);
        } else {
          toast.info(`No match for "${name || email}". Add manually.`);
          resetMemberForm();
          setShowMemberDialog(true);
        }
      } catch {
        toast.error("Contacts access denied or unavailable");
      }
    } else {
      toast.info("Contact picker is only available on iOS and Android. Tap \"Add Member\" to add manually.");
    }
  };

  // ── Derived data ──────────────────────────────────────────────────────────

  if (!user || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#727CFF] animate-spin" />
      </div>
    );
  }

  const getMemberUser = (memberEmail) => allUsers.find((u) => u.email === memberEmail);

  const enrichedMembers = members.map((member) => {
    const linkedUser = getMemberUser(member.created_by);
    const eng = engagementMap[member.id];
    return {
      ...member,
      full_name: member.name || linkedUser?.full_name || member.created_by,
      email: member.created_by,
      user_role: member.role || linkedUser?.role || "member",
      phone: member.phone || linkedUser?.phone || "",
      last_check_in: eng?.last_check_in || null,
      lifetime_check_ins: eng?.lifetime_check_ins || 0,
    };
  });

  // Volunteers tab: same source, filtered by role — matches "Volunteer" filter chip exactly
  const volunteerMembers = enrichedMembers.filter((m) => m.user_role === "volunteer");

  const applyFilters = (list, { lockRole } = {}) => list.filter((member) => {
    const matchesSearch = !searchQuery ||
      member.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      member.email?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTier = filterTier === "all" || member.membership_tier === filterTier;
    const matchesRole = lockRole
      ? member.user_role === lockRole
      : filterRole === "all" || (member.user_role || "member") === filterRole;
    let matchesActivity = true;
    if (filterActivity !== "all") {
      const lastTs = member.last_check_in ? new Date(member.last_check_in).getTime() : 0;
      const now = Date.now();
      if (filterActivity === "recent") matchesActivity = lastTs > 0 && now - lastTs <= 30 * 86400_000;
      else if (filterActivity === "dormant") matchesActivity = lastTs > 0 && now - lastTs > 90 * 86400_000;
      else if (filterActivity === "never") matchesActivity = lastTs === 0;
    }
    return matchesSearch && matchesTier && matchesRole && matchesActivity;
  }).sort((a, b) => {
    if (sortBy === "name") return (a.full_name || "").localeCompare(b.full_name || "");
    if (sortBy === "joined") return new Date(b.joined_date || 0) - new Date(a.joined_date || 0);
    const ad = a.last_check_in ? new Date(a.last_check_in).getTime() : 0;
    const bd = b.last_check_in ? new Date(b.last_check_in).getTime() : 0;
    return bd - ad;
  });

  const filteredMembers = applyFilters(enrichedMembers);
  const filteredVolunteers = applyFilters(volunteerMembers, { lockRole: "volunteer" });

  const tierCounts = {
    online: enrichedMembers.filter((m) => m.membership_tier === "online").length,
    tdh: enrichedMembers.filter((m) => m.membership_tier === "tdh").length,
    marquee: enrichedMembers.filter((m) => m.membership_tier === "marquee").length,
    business: enrichedMembers.filter((m) => m.membership_tier === "business").length,
  };

  const volTierCounts = {
    online: volunteerMembers.filter((m) => m.membership_tier === "online").length,
    tdh: volunteerMembers.filter((m) => m.membership_tier === "tdh").length,
    marquee: volunteerMembers.filter((m) => m.membership_tier === "marquee").length,
    business: volunteerMembers.filter((m) => m.membership_tier === "business").length,
  };

  // ── Card renderer (shared between Members and Volunteers tabs) ─────────────

  const renderMemberCard = (member, index) => {
    const memberEmail = (member.email || member.created_by || "").toLowerCase();
    const isCheckedIn = !!tonightEvent && !!memberEmail && eventCheckIns.some((c) => (c.user_email || "").toLowerCase() === memberEmail);
    const guestLimit = GUEST_LIMITS[member.membership_tier] || 0;
    const guestsUsed = member.guests_used_this_year || 0;
    const initials = (member.full_name || "?").split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();
    const sub = member.email ? subByEmail.get(String(member.email).toLowerCase()) : null;
    const hasPhone = !!member.phone;

    return (
      <motion.div
        key={member.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.015 }}
      >
        <Card
          className={`relative bg-gradient-to-br from-white/[0.04] to-transparent border transition-all p-4 cursor-pointer ${
            isCheckedIn
              ? "border-green-500/60 ring-1 ring-green-500/30 shadow-[0_0_20px_-8px_rgba(34,197,94,0.5)]"
              : "border-white/[0.08] hover:border-[#3210FC]/50"
          }`}
          onClick={() => navigate(createPageUrl("MemberProfile") + "?id=" + member.id)}
        >
          {/* Bulk-select checkbox */}
          {hasRole(user, "manager") && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setSelectedIds((prev) => {
                  const next = new Set(prev);
                  if (next.has(member.id)) next.delete(member.id);
                  else next.add(member.id);
                  return next;
                });
              }}
              className={`absolute top-2 right-2 w-5 h-5 rounded border flex items-center justify-center transition-all ${
                selectedIds.has(member.id) ? "bg-[#3210FC] border-[#3210FC]" : "bg-white/[0.04] border-white/20 hover:border-white/40"
              }`}
            >
              {selectedIds.has(member.id) && <CheckCircle className="w-3 h-3 text-white" />}
            </button>
          )}

          {/* Header: Avatar + Name + badges */}
          <div className="flex items-start gap-3 mb-3">
            <div className={`w-11 h-11 rounded-xl ${tierColors[member.membership_tier] || "bg-gray-600"} flex items-center justify-center text-white font-bold text-sm shrink-0`}>
              {member.avatar_url ? (
                <img src={member.avatar_url} alt="" className="w-full h-full rounded-xl object-cover" />
              ) : initials}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-white font-semibold text-sm truncate">{member.full_name}</h3>
                {isCheckedIn && (
                  <Badge className="bg-green-500/20 text-green-300 border-0 text-[10px] gap-1">
                    <CheckCircle className="w-3 h-3" /> Signed in
                  </Badge>
                )}
              </div>
              <p className="text-[#727CFF] text-xs truncate">{member.email}</p>
              {hasPhone && (
                <p className="text-white/40 text-xs truncate flex items-center gap-1 mt-0.5">
                  <Phone className="w-2.5 h-2.5" /> {member.phone}
                </p>
              )}
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <Badge className={`${tierColors[member.membership_tier]} text-white text-[10px] px-1.5 py-0`}>
                  {tierLabels[member.membership_tier] || "Unknown"}
                </Badge>
                {member.circle_so_id && (
                  <Badge className="bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-[10px] px-1.5 py-0 gap-1" title="Synced from Circle.so">
                    <span className="w-1 h-1 rounded-full bg-cyan-400" />Circle
                  </Badge>
                )}
                {sub && (
                  <Badge className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] px-1.5 py-0">
                    {String(sub.billing_cycle || "").toLowerCase() === "yearly" ? "YEARLY" : "SUB"}
                  </Badge>
                )}
                {/* Role selector → opens multi-role modal */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setRoleModalMember(member);
                    setShowRoleModal(true);
                  }}
                  className={`h-5 text-[10px] rounded px-1.5 font-medium text-white bg-gradient-to-r ${getRoleBadgeColor(member.user_role || "member")} hover:opacity-90 transition-opacity`}
                >
                  {getRoleLabel(member.user_role || "member")}
                </button>
              </div>
              {member.last_check_in && (
                <p className="text-white/40 text-[10px] mt-1 flex items-center gap-1">
                  <CheckCircle className="w-2.5 h-2.5" /> Last check-in {format(new Date(member.last_check_in), "MMM d, yyyy")}
                </p>
              )}
            </div>
          </div>

          {/* Guest Tracker */}
          {guestLimit > 0 && (
            <div className="mb-3 px-1">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-[#727CFF] flex items-center gap-1"><Gift className="w-3 h-3" /> Guests</span>
                <span className="text-white/60">{guestsUsed} / {guestLimit} used</span>
              </div>
              <div className="h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${guestsUsed >= guestLimit ? "bg-red-500" : "bg-[#3210FC]"}`}
                  style={{ width: `${Math.min((guestsUsed / guestLimit) * 100, 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-1.5 flex-wrap">
            <Button
              onClick={(e) => { e.stopPropagation(); openEditMember(member); }}
              size="sm" variant="outline"
              className="border-white/[0.08] text-[#727CFF] hover:text-white text-xs h-7 px-2"
            >
              <Edit className="w-3 h-3 mr-1" />Edit
            </Button>

            {tonightEvent && !isCheckedIn && (
              <Button
                onClick={(e) => { e.stopPropagation(); checkInMemberMutation.mutate(member); }}
                size="sm" variant="outline"
                className="border-green-500/30 text-green-400 hover:text-green-300 text-xs h-7 px-2"
              >
                <QrCode className="w-3 h-3 mr-1" />Check In
              </Button>
            )}

            {tonightEvent && isCheckedIn && (
              <Button
                onClick={(e) => {
                  e.stopPropagation();
                  if (window.confirm(`Undo check-in for ${member.full_name || member.name}?`)) {
                    undoCheckInMutation.mutate(member);
                  }
                }}
                size="sm" variant="outline"
                className="border-amber-500/30 text-amber-400 hover:text-amber-300 text-xs h-7 px-2"
                disabled={undoCheckInMutation.isPending}
              >
                <svg className="w-3 h-3 mr-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 1 0 .49-4" /></svg>
                Undo
              </Button>
            )}

            {tonightEvent && guestLimit > 0 && guestsUsed < guestLimit && (
              <Button
                onClick={(e) => { e.stopPropagation(); setSelectedMember(member); setShowGuestDialog(true); }}
                size="sm" variant="outline"
                className="border-[#727CFF]/30 text-[#727CFF] hover:text-white text-xs h-7 px-2"
              >
                <UserPlus className="w-3 h-3 mr-1" />Guest
              </Button>
            )}

            {tonightEvent && (
              <Button
                onClick={(e) => { e.stopPropagation(); setSelectedMember(member); setCompForm({ name: "", role: "VIP", notes: "" }); setShowCompDialog(true); }}
                size="sm" variant="outline"
                className="border-amber-500/30 text-amber-400 hover:text-amber-300 text-xs h-7 px-2"
              >
                <Ticket className="w-3 h-3 mr-1" />Comp
              </Button>
            )}

            {/* Phone: Call */}
            {hasPhone && (
              <Button asChild size="sm" variant="outline" className="border-green-500/20 text-green-400/80 hover:text-green-300 text-xs h-7 px-2" onClick={(e) => e.stopPropagation()}>
                <a href={`tel:${member.phone}`}>
                  <Phone className="w-3 h-3 mr-1" />Call
                </a>
              </Button>
            )}

            {/* SMS with template picker */}
            {hasPhone && (
              <Button
                onClick={(e) => { e.stopPropagation(); setSmsTarget(member); setShowSmsModal(true); }}
                size="sm" variant="outline"
                className="border-blue-500/20 text-blue-400/80 hover:text-blue-300 text-xs h-7 px-2"
              >
                <MessageSquare className="w-3 h-3 mr-1" />Text
              </Button>
            )}

            {/* Quick task + shift assignment */}
            {hasRole(user, "manager") && (
              <Button
                onClick={(e) => { e.stopPropagation(); setQuickTaskMember(member); setShowQuickTask(true); }}
                size="sm" variant="outline"
                className="border-violet-500/20 text-violet-400/80 hover:text-violet-300 text-xs h-7 px-2"
                title="Assign a task to this person"
              >
                <ClipboardList className="w-3 h-3 mr-1" />+Task
              </Button>
            )}
            {hasRole(user, "manager") && upcomingShifts.length > 0 && (
              <Button
                onClick={(e) => { e.stopPropagation(); setShiftAssignMember(member); setShowShiftAssign(true); }}
                size="sm" variant="outline"
                className="border-cyan-500/20 text-cyan-400/80 hover:text-cyan-300 text-xs h-7 px-2"
                title="Assign to a volunteer shift"
              >
                <Calendar className="w-3 h-3 mr-1" />+Shift
              </Button>
            )}

            <Button
              onClick={(e) => { e.stopPropagation(); if (window.confirm(`Delete "${member.full_name}"?`)) deleteMemberMutation.mutate(member.id); }}
              size="sm" variant="ghost"
              className="text-red-400/50 hover:text-red-400 text-xs h-7 px-2 ml-auto"
            >
              <Trash2 className="w-3 h-3" />
            </Button>
          </div>
        </Card>
      </motion.div>
    );
  };

  // ── Filter UI helpers ─────────────────────────────────────────────────────

  const TierChips = ({ counts }) => (
    <div className="flex gap-2 flex-wrap mb-4">
      {Object.entries(counts).map(([tier, count]) => (
        <button
          key={tier}
          onClick={() => setFilterTier(filterTier === tier ? "all" : tier)}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
            filterTier === tier ? `${tierColors[tier]} text-white` : "bg-white/[0.04] text-white/50 hover:text-white hover:bg-white/[0.08]"
          }`}
        >
          {tierLabels[tier]} ({count})
        </button>
      ))}
      {filterTier !== "all" && (
        <button onClick={() => setFilterTier("all")} className="px-3 py-1.5 rounded-lg text-xs font-medium text-[#727CFF] hover:text-white transition-all">
          Clear
        </button>
      )}
    </div>
  );

  const ActivityChips = () => (
    <div className="flex gap-2 flex-wrap mb-4 items-center">
      <span className="text-[10px] uppercase tracking-wider text-white/30 mr-1">Activity</span>
      {[
        { key: "all", label: "Anytime" },
        { key: "recent", label: "Active (30d)" },
        { key: "dormant", label: "Dormant (>90d)" },
        { key: "never", label: "Never checked in" },
      ].map((a) => (
        <button
          key={a.key}
          onClick={() => setFilterActivity(a.key)}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all ${
            filterActivity === a.key ? "bg-emerald-600 text-white" : "bg-white/[0.04] text-white/50 hover:text-white hover:bg-white/[0.08]"
          }`}
        >
          {a.label}
        </button>
      ))}
    </div>
  );

  const SearchBar = () => (
    <div className="relative mb-4">
      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-[#727CFF]" />
      <Input
        placeholder="Search by name or email..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        className="pl-10 bg-white/[0.05] border-white/[0.08] text-white"
      />
    </div>
  );

  const SortBulkBar = ({ list }) => (
    <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
      <div className="flex items-center gap-2">
        <Button
          size="sm" variant="outline"
          className="border-white/[0.08] text-white/70 hover:text-white h-8"
          onClick={() => {
            if (selectedIds.size === list.length) setSelectedIds(new Set());
            else setSelectedIds(new Set(list.map((m) => m.id)));
          }}
        >
          {selectedIds.size === list.length && list.length > 0 ? "Clear selection" : `Select all (${list.length})`}
        </Button>
        {selectedIds.size > 0 && hasRole(user, "manager") && (
          <>
            <Badge className="bg-[#3210FC]/20 text-[#727CFF] border-0">{selectedIds.size} selected</Badge>
            <Button size="sm" className="bg-[#3210FC] hover:bg-[#3210FC]/90 h-8" onClick={() => setBulkMessageOpen(true)}>
              <Send className="w-3 h-3 mr-1" /> Message
            </Button>
            <Select onValueChange={(tier) => bulkSetTierMutation.mutate({ ids: Array.from(selectedIds), tier })}>
              <SelectTrigger className="bg-white/[0.04] border-white/10 text-white h-8 w-[140px]"><SelectValue placeholder="Bulk tier..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="online">Online</SelectItem>
                <SelectItem value="tdh">The District House</SelectItem>
                <SelectItem value="marquee">Marquee</SelectItem>
                <SelectItem value="business">Business</SelectItem>
              </SelectContent>
            </Select>
          </>
        )}
      </div>
      <div className="flex items-center gap-2">
        <span className="text-white/40 text-xs flex items-center gap-1"><ArrowDownAZ className="w-3 h-3" /> Sort</span>
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="bg-white/[0.04] border-white/10 text-white h-8 w-[170px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="last_check_in">Last check-in</SelectItem>
            <SelectItem value="name">Name (A-Z)</SelectItem>
            <SelectItem value="joined">Recently joined</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );

  const EmptyCards = ({ label }) => (
    <Card className="md:col-span-2 xl:col-span-3 bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-12 text-center">
      <User className="w-16 h-16 text-[#727CFF] mx-auto mb-4 opacity-50" />
      <p className="text-white/80 mb-2">{label}</p>
    </Card>
  );

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen pt-20 p-4 md:p-6">
      <div className="max-w-7xl mx-auto">

        {/* Page Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="d216-heading text-3xl font-bold text-white mb-1">People</h1>
            <p className="text-white/40 text-sm">{enrichedMembers.length} total members · {volunteerMembers.length} volunteers</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button
              onClick={handleAddFromContacts}
              variant="outline" size="sm"
              className="border-white/[0.08] text-white/60 hover:text-white"
              title="Add from phone contacts (iOS/Android)"
            >
              <Smartphone className="w-4 h-4 mr-1" />Contacts
            </Button>
            <Button
              onClick={() => { resetMemberForm(); setEditingMember(null); setShowMemberDialog(true); }}
              className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
              size="sm"
            >
              <Plus className="w-4 h-4 mr-1" />Add Member
            </Button>
            <Button
              onClick={handleSyncWooCommerce}
              disabled={syncingWP}
              variant="outline" size="sm"
              className="border-white/[0.08] text-[#727CFF]"
            >
              {syncingWP ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="bg-white/[0.04] border border-white/[0.06] rounded-xl p-1 mb-6">
            <TabsTrigger value="members" className="rounded-lg data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/40">
              Members ({enrichedMembers.length})
            </TabsTrigger>
            <TabsTrigger value="volunteers" className="rounded-lg data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/40">
              Volunteers ({volunteerMembers.length})
            </TabsTrigger>
            <TabsTrigger value="tasks" className="rounded-lg data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/40">
              Tasks
            </TabsTrigger>
          </TabsList>

          {/* ── MEMBERS TAB ──────────────────────────────────────────────── */}
          <TabsContent value="members">
            <TierChips counts={tierCounts} />

            {/* Role filter chips */}
            <div className="flex gap-2 flex-wrap mb-4 items-center">
              <span className="text-[10px] uppercase tracking-wider text-white/30 mr-1">Role</span>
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
                    filterRole === r.key ? "bg-[#3210FC] text-white" : "bg-white/[0.04] text-white/50 hover:text-white hover:bg-white/[0.08]"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <ActivityChips />

            {(filterRole !== "all" || filterActivity !== "all" || filterTier !== "all") && (
              <div className="flex justify-end mb-2">
                <button
                  onClick={() => { setFilterRole("all"); setFilterActivity("all"); setFilterTier("all"); }}
                  className="text-[11px] text-[#727CFF] hover:text-white transition-all"
                >
                  Reset all filters
                </button>
              </div>
            )}

            <SearchBar />
            <SortBulkBar list={filteredMembers} />

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filteredMembers.length === 0
                ? <EmptyCards label="No members found" />
                : filteredMembers.map(renderMemberCard)}
            </div>
          </TabsContent>

          {/* ── VOLUNTEERS TAB ────────────────────────────────────────────── */}
          <TabsContent value="volunteers">
            <div className="mb-4">
              <p className="text-white/50 text-sm">
                {volunteerMembers.length} member{volunteerMembers.length !== 1 ? "s" : ""} with Volunteer role — same as the "Volunteer" filter on the Members tab.
              </p>
            </div>

            <TierChips counts={volTierCounts} />
            <ActivityChips />
            <SearchBar />
            <SortBulkBar list={filteredVolunteers} />

            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filteredVolunteers.length === 0
                ? <EmptyCards label={volunteerMembers.length === 0 ? "No members have the Volunteer role yet" : "No volunteers match these filters"} />
                : filteredVolunteers.map(renderMemberCard)}
            </div>
          </TabsContent>

          {/* ── TASKS TAB ────────────────────────────────────────────────── */}
          <TabsContent value="tasks">
            <StaffTasks embedded />
          </TabsContent>
        </Tabs>
      </div>

      {/* ── DIALOGS ───────────────────────────────────────────────────────── */}

      {/* Member Create/Edit */}
      <Dialog open={showMemberDialog} onOpenChange={(open) => { if (!open) { setShowMemberDialog(false); setEditingMember(null); } }}>
        <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-white text-2xl">{editingMember ? "Edit Member" : "Add Member"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Membership Tier</label>
              <Select value={memberForm.membership_tier} onValueChange={(val) => setMemberForm({ ...memberForm, membership_tier: val })}>
                <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-[#1a1145] border-white/10">
                  <SelectItem value="online" className="text-white">Online</SelectItem>
                  <SelectItem value="tdh" className="text-white">The District House</SelectItem>
                  <SelectItem value="marquee" className="text-white">Marquee</SelectItem>
                  <SelectItem value="business" className="text-white">Business</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Bio</label>
              <Textarea value={memberForm.bio} onChange={(e) => setMemberForm({ ...memberForm, bio: e.target.value })} className="bg-white/[0.05] border-white/[0.08] text-white h-24" placeholder="Member biography..." />
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Interests (comma separated)</label>
              <Input value={memberForm.interests} onChange={(e) => setMemberForm({ ...memberForm, interests: e.target.value })} className="bg-white/[0.05] border-white/[0.08] text-white" placeholder="psychedelics, wellness, community" />
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Joined Date</label>
              <Input type="date" value={memberForm.joined_date} onChange={(e) => setMemberForm({ ...memberForm, joined_date: e.target.value })} className="bg-white/[0.05] border-white/[0.08] text-white" />
            </div>
            <div className="flex gap-3 pt-4">
              <Button variant="outline" onClick={() => { setShowMemberDialog(false); setEditingMember(null); }} className="flex-1 border-white/[0.08] text-[#727CFF]">Cancel</Button>
              <Button onClick={handleSaveMember} disabled={createMemberMutation.isPending || updateMemberMutation.isPending} className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white">
                {(createMemberMutation.isPending || updateMemberMutation.isPending) ? "Saving..." : editingMember ? "Save Changes" : "Create Member"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Guest */}
      <Dialog open={showGuestDialog} onOpenChange={(open) => { if (!open) setShowGuestDialog(false); }}>
        <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white text-xl">Add Guest for {selectedMember?.full_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <p className="text-sm text-[#727CFF]">
              {selectedMember && `${selectedMember.guests_used_this_year || 0} / ${GUEST_LIMITS[selectedMember.membership_tier] || 0} guests used this year`}
            </p>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Guest Name *</label>
              <Input value={guestForm.guest_name} onChange={(e) => setGuestForm({ ...guestForm, guest_name: e.target.value })} className="bg-white/[0.05] border-white/[0.08] text-white" placeholder="Guest's full name" />
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Notes</label>
              <Input value={guestForm.notes} onChange={(e) => setGuestForm({ ...guestForm, notes: e.target.value })} className="bg-white/[0.05] border-white/[0.08] text-white" placeholder="Optional notes" />
            </div>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" onClick={() => setShowGuestDialog(false)} className="flex-1 border-white/[0.08] text-[#727CFF]">Cancel</Button>
              <Button onClick={() => addGuestMutation.mutate({ member: selectedMember, guestData: guestForm })} disabled={!guestForm.guest_name || addGuestMutation.isPending} className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white">
                {addGuestMutation.isPending ? "Adding..." : "Add Guest"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Comp */}
      <Dialog open={showCompDialog} onOpenChange={(open) => { if (!open) setShowCompDialog(false); }}>
        <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white text-xl">Add Comp for {selectedMember?.full_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Name on Comp *</label>
              <Input value={compForm.name} onChange={(e) => setCompForm({ ...compForm, name: e.target.value })} className="bg-white/[0.05] border-white/[0.08] text-white" placeholder="Name" />
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Reason / Role</label>
              <select value={compForm.role} onChange={(e) => setCompForm({ ...compForm, role: e.target.value })} className="w-full rounded-md bg-white/[0.05] border border-white/[0.08] text-white px-3 py-2 text-sm">
                {["VIP", "Press", "Partner", "Speaker", "Sponsor", "Staff", "Other"].map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Notes</label>
              <Input value={compForm.notes} onChange={(e) => setCompForm({ ...compForm, notes: e.target.value })} className="bg-white/[0.05] border-white/[0.08] text-white" />
            </div>
            <div className="flex gap-3 pt-2">
              <Button variant="outline" onClick={() => setShowCompDialog(false)} className="flex-1 border-white/[0.08] text-[#727CFF]">Cancel</Button>
              <Button onClick={() => addCompMutation.mutate({ ...compForm, email: selectedMember?.email })} disabled={!compForm.name || addCompMutation.isPending} className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white">
                {addCompMutation.isPending ? "Adding..." : "Add Comp"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Bulk Message */}
      <Dialog open={bulkMessageOpen} onOpenChange={setBulkMessageOpen}>
        <DialogContent className="bg-[#1a1145] border-white/10 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-white">Message {selectedIds.size} member{selectedIds.size === 1 ? "" : "s"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <Input placeholder="Subject" value={bulkSubject} onChange={(e) => setBulkSubject(e.target.value)} className="bg-white/[0.04] border-white/10 text-white" />
            <Textarea placeholder="Message" value={bulkBody} onChange={(e) => setBulkBody(e.target.value)} rows={6} className="bg-white/[0.04] border-white/10 text-white" />
            <p className="text-white/40 text-[11px]">Sends in-app notification + email. Synthetic guest+/comp+ addresses are skipped.</p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setBulkMessageOpen(false)} className="flex-1 border-white/[0.08] text-[#727CFF]">Cancel</Button>
              <Button
                onClick={() => {
                  const recipients = enrichedMembers.filter((m) => selectedIds.has(m.id)).map((m) => (m.email || "").toLowerCase()).filter(Boolean);
                  bulkMessageMutation.mutate({ recipients, subject: bulkSubject.trim(), message: bulkBody.trim() });
                }}
                disabled={!bulkSubject.trim() || !bulkBody.trim() || bulkMessageMutation.isPending}
                className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
              >
                {bulkMessageMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <><Send className="w-3 h-3 mr-1" />Send</>}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Multi-role modal */}
      <MultiRoleModal
        open={showRoleModal}
        onOpenChange={setShowRoleModal}
        member={roleModalMember}
        onSave={(role) => updateRoleMutation.mutate({ email: roleModalMember?.email || roleModalMember?.created_by, role })}
        saving={updateRoleMutation.isPending}
      />

      {/* SMS Template picker */}
      <Dialog open={showSmsModal} onOpenChange={setShowSmsModal}>
        <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white">Text {smsTarget?.full_name}</DialogTitle>
          </DialogHeader>
          <p className="text-white/40 text-xs mb-3">
            Sending to <span className="text-[#727CFF]">{smsTarget?.phone}</span> — choose a template or open a blank message.
          </p>
          <div className="space-y-2">
            {SMS_TEMPLATES.map((tmpl, i) => (
              <button
                key={i}
                onClick={() => {
                  window.open(`sms:${smsTarget?.phone}?body=${encodeURIComponent(tmpl.body)}`, "_self");
                  setShowSmsModal(false);
                }}
                className="w-full text-left p-3 rounded-xl bg-white/[0.04] hover:bg-[#3210FC]/15 border border-white/[0.08] hover:border-[#3210FC]/40 transition-all"
              >
                <div className="text-white text-sm font-medium">{tmpl.label}</div>
                <div className="text-white/50 text-xs mt-1 line-clamp-2">{tmpl.body}</div>
              </button>
            ))}
            <button
              onClick={() => {
                window.open(`sms:${smsTarget?.phone}`, "_self");
                setShowSmsModal(false);
              }}
              className="w-full text-left p-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] transition-all"
            >
              <div className="text-white/60 text-sm font-medium">Custom message</div>
              <div className="text-white/30 text-xs mt-0.5">Open SMS app without pre-filled text</div>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Quick task assignment */}
      <QuickTaskDialog
        open={showQuickTask}
        onOpenChange={setShowQuickTask}
        member={quickTaskMember}
        events={taskEvents}
        onSubmit={(data) => quickTaskMutation.mutate(data)}
        submitting={quickTaskMutation.isPending}
      />

      {/* Shift assignment from member card */}
      <Dialog open={showShiftAssign} onOpenChange={(open) => { setShowShiftAssign(open); if (!open) setShiftAssignMember(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white">Assign to Shift</DialogTitle>
          </DialogHeader>
          {shiftAssignMember && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#3210FC]/40 to-[#727CFF]/40 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                  {(shiftAssignMember.full_name || 'U').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <p className="text-white text-sm font-medium">{shiftAssignMember.full_name}</p>
                  <p className="text-white/50 text-xs">{shiftAssignMember.email}</p>
                </div>
              </div>
              <p className="text-[11px] text-[#727CFF]/70 uppercase tracking-widest font-semibold">Upcoming Shifts</p>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {upcomingShifts.map(shift => {
                  const isFull = (shift.positions_filled || 0) >= shift.positions_available;
                  return (
                    <button
                      key={shift.id}
                      onClick={() => shiftAssignMutation.mutate({ member: shiftAssignMember, shift })}
                      disabled={isFull || shiftAssignMutation.isPending}
                      className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all ${
                        isFull
                          ? 'border-white/[0.04] opacity-40 cursor-not-allowed bg-white/[0.02]'
                          : 'border-white/[0.06] hover:border-cyan-500/40 hover:bg-cyan-500/5 bg-white/[0.03]'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center flex-shrink-0">
                        <Clock className="w-4 h-4 text-cyan-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-white text-sm font-medium truncate">{shift.shift_name || 'Shift'}</p>
                        <p className="text-white/50 text-xs">
                          {format(new Date(shift.start_time), "MMM d · h:mm a")} – {format(new Date(shift.end_time), "h:mm a")}
                        </p>
                      </div>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${isFull ? 'bg-red-500/20 text-red-400' : 'bg-green-500/20 text-green-400'}`}>
                        {shift.positions_filled || 0}/{shift.positions_available}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────

function MultiRoleModal({ open, onOpenChange, member, onSave, saving }) {
  const [selected, setSelected] = React.useState([]);

  React.useEffect(() => {
    if (open && member) {
      const level = ROLE_LEVEL[member.user_role] ?? 0;
      setSelected(ROLE_ORDER.filter((r) => (ROLE_LEVEL[r] ?? 0) <= level));
    }
  }, [open, member]);

  const handleToggle = (role) => {
    const level = ROLE_LEVEL[role] ?? 0;
    setSelected((prev) => {
      const has = prev.includes(role);
      if (has) return prev.filter((r) => (ROLE_LEVEL[r] ?? 0) < level);
      return ROLE_ORDER.filter((r) => (ROLE_LEVEL[r] ?? 0) <= level);
    });
  };

  // Save the highest selected role — roles are hierarchical so highest implies all lower
  const highest = selected.reduce((max, r) => (ROLE_LEVEL[r] ?? 0) > (ROLE_LEVEL[max] ?? 0) ? r : max, "member");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-md">
        <DialogHeader>
          <DialogTitle className="text-white">Roles — {member?.full_name}</DialogTitle>
        </DialogHeader>
        <p className="text-white/40 text-xs mb-3">
          Roles are hierarchical. A higher role includes all privileges below it.
        </p>
        <div className="space-y-2">
          {ROLE_ORDER.map((role) => {
            const isSelected = selected.includes(role);
            const isCurrent = role === (member?.user_role || "member");
            return (
              <button
                key={role}
                onClick={() => handleToggle(role)}
                className={`w-full flex items-center gap-3 p-3 rounded-xl text-left transition-all border ${
                  isSelected ? "bg-[#3210FC]/15 border-[#3210FC]/50" : "bg-white/[0.03] border-white/[0.08] hover:border-white/20"
                }`}
              >
                <div className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-all ${
                  isSelected ? "bg-[#3210FC] border-[#3210FC]" : "bg-transparent border-white/30"
                }`}>
                  {isSelected && <Check className="w-3 h-3 text-white" />}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`text-sm font-semibold ${isSelected ? "text-white" : "text-white/60"}`}>
                      {getRoleLabel(role)}
                    </span>
                    {isCurrent && (
                      <Badge className="text-[9px] px-1 py-0 bg-[#727CFF]/20 text-[#727CFF] border-0">current</Badge>
                    )}
                  </div>
                  <p className="text-white/40 text-xs mt-0.5">{ROLE_DESCRIPTIONS[role]}</p>
                </div>
              </button>
            );
          })}
        </div>
        <p className="text-white/30 text-xs mt-3">
          Will save as: <span className="text-[#727CFF] font-medium">{getRoleLabel(highest)}</span>
        </p>
        <div className="flex gap-3 mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="flex-1 border-white/[0.08] text-[#727CFF]">Cancel</Button>
          <Button onClick={() => onSave(highest)} disabled={saving} className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function QuickTaskDialog({ open, onOpenChange, member, events, onSubmit, submitting }) {
  const [name, setName] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [priority, setPriority] = React.useState("medium");
  const [eventId, setEventId] = React.useState("general");
  const [dueTime, setDueTime] = React.useState("");

  React.useEffect(() => {
    if (open) { setName(""); setNotes(""); setPriority("medium"); setEventId("general"); setDueTime(""); }
  }, [open]);

  const submit = () => {
    if (!name.trim()) { toast.error("Task name required"); return; }
    onSubmit({
      task_name: name.trim(),
      notes: notes.trim() || null,
      task_category: "general",
      priority,
      assigned_volunteer_email: member?.email || null,
      assigned_volunteer_name: member?.full_name || null,
      event_id: eventId || "general",
      due_time: dueTime ? new Date(dueTime).toISOString() : null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-md text-white">
        <DialogHeader>
          <DialogTitle>Assign Task to {member?.full_name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 mt-1">
          <div>
            <label className="text-white/60 text-xs uppercase tracking-wider">Task name *</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Set up bar at 6:30" className="bg-white/[0.04] border-white/[0.08] text-white mt-1" />
          </div>
          <div>
            <label className="text-white/60 text-xs uppercase tracking-wider">Notes</label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="bg-white/[0.04] border-white/[0.08] text-white mt-1" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-white/60 text-xs uppercase tracking-wider">Priority</label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger className="bg-white/[0.04] border-white/[0.08] text-white mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-white/60 text-xs uppercase tracking-wider">Event</label>
              <Select value={eventId} onValueChange={setEventId}>
                <SelectTrigger className="bg-white/[0.04] border-white/[0.08] text-white mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">General (no event)</SelectItem>
                  {events.map((ev) => (
                    <SelectItem key={ev.id} value={ev.id}>{ev.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <label className="text-white/60 text-xs uppercase tracking-wider">Due (optional)</label>
            <Input type="datetime-local" value={dueTime} onChange={(e) => setDueTime(e.target.value)} className="bg-white/[0.04] border-white/[0.08] text-white mt-1" />
          </div>
        </div>
        <DialogFooter className="mt-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="text-white/60">Cancel</Button>
          <Button onClick={submit} disabled={submitting} className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white">
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create & Assign"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

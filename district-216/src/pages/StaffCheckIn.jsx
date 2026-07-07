import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { hasRole, isAdmin } from "@/lib/roles";
import {
  ArrowLeft, Search, CheckCircle, Users, Gift,
  UserCheck, AlertCircle, QrCode, Hash,
  CheckCircle2, Ticket, Package, Calendar, Clock, MapPin,
  Plus, Trash2, Undo2, ClipboardList, Copy, Check,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import EventsSectionTabs from "../components/staff/EventsSectionTabs";
import { useTonightEvent } from "@/hooks/useTonightEvent";
import { GUEST_LIMITS } from "@/lib/membership";
import { useCheckInSuccess } from "@/components/shared/CheckInSuccessBanner";
import { recordSignIn, removeSignIn } from "@/lib/signIns";

export default function StaffCheckIn() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("all"); // all | checked_in | not_yet
  const [filterTier, setFilterTier] = useState("all");
  const [filterRole, setFilterRole] = useState("all");
  const [pinInput, setPinInput] = useState("");
  const [checkInMethod, setCheckInMethod] = useState("search");
  const [showAddVolunteer, setShowAddVolunteer] = useState(false);
  const [showAddComp, setShowAddComp] = useState(false);
  const [volunteerForm, setVolunteerForm] = useState({ name: "", email: "", phone: "", role: "", notes: "" });
  const [compForm, setCompForm] = useState({ name: "", email: "", phone: "", role: "VIP", notes: "" });
  const [showCloseEvent, setShowCloseEvent] = useState(false);
  const [summaryCopied, setSummaryCopied] = useState(false);

  const { user } = useAuth();
  const { showCheckInSuccess } = useCheckInSuccess();

  React.useEffect(() => {
    if (user && !hasRole(user, 'volunteer')) {
      navigate(createPageUrl("StaffDashboard"));
    }
  }, [user]);

  const { data: tonightEvent } = useTonightEvent();

  const { data: volunteers = [] } = useQuery({
    queryKey: ['volunteers', tonightEvent?.id],
    queryFn: async () => {
      const { data } = await supabase.from('volunteers').select('*').eq('event_id', tonightEvent.id);
      return data || [];
    },
    enabled: !!tonightEvent,
  });

  const { data: comps = [] } = useQuery({
    queryKey: ['comps', tonightEvent?.id],
    queryFn: async () => {
      const { data } = await supabase.from('comps').select('*').eq('event_id', tonightEvent.id);
      return data || [];
    },
    enabled: !!tonightEvent,
  });

  const { data: rsvps = [] } = useQuery({
    queryKey: ['rsvps', tonightEvent?.id],
    queryFn: async () => {
      const { data } = await supabase.from('rsvps').select('*').eq('event_id', tonightEvent.id).eq('status', 'going');
      return data || [];
    },
    enabled: !!tonightEvent,
  });

  const { data: vendorCheckIns = [] } = useQuery({
    queryKey: ['vendor-checkins', tonightEvent?.id],
    queryFn: async () => {
      const { data } = await supabase.from('vendor_check_ins').select('*').eq('event_id', tonightEvent.id);
      return data || [];
    },
    enabled: !!tonightEvent && tonightEvent.event_type === 'marquee',
  });

  const { data: allMembers = [] } = useQuery({
    queryKey: ['all-members-for-checkin'],
    queryFn: async () => {
      const { data } = await supabase.from('members').select('*');
      return data || [];
    },
    enabled: !!user && !!tonightEvent,
  });

  const { data: eventCheckIns = [] } = useQuery({
    queryKey: ['event-check-ins', tonightEvent?.id],
    queryFn: async () => {
      const { data } = await supabase.from('event_check_ins').select('*').eq('event_id', tonightEvent.id).is('checked_out_at', null);
      return data || [];
    },
    enabled: !!tonightEvent,
    staleTime: 1000 * 10
  });

  const checkInVolunteerMutation = useMutation({
    mutationFn: async ({ id, volunteer }) => {
      await supabase.from('volunteers').update({
        status: 'checked_in',
        check_in_time: new Date().toISOString()
      }).eq('id', id);
      await supabase.from('event_check_ins').insert({
        event_id: tonightEvent.id,
        user_email: volunteer.email,
        user_name: volunteer.name,
        check_in_time: new Date().toISOString(),
        check_in_method: 'manual',
      });
      recordSignIn(supabase, {
        eventId: tonightEvent.id,
        name: volunteer.name,
        email: volunteer.email,
        signInType: 'volunteer',
        source: 'manual',
        checkedInBy: user?.id,
      });
      return volunteer;
    },
    onSuccess: (volunteer) => {
      queryClient.invalidateQueries({ queryKey: ['volunteers'] });
      queryClient.invalidateQueries({ queryKey: ['event-check-ins'] });
      showCheckInSuccess({ name: volunteer.name, sublabel: 'Volunteer' });
    },
  });

  const checkInCompMutation = useMutation({
    mutationFn: async ({ id, comp }) => {
      await supabase.from('comps').update({
        status: 'checked_in',
        check_in_time: new Date().toISOString()
      }).eq('id', id);
      await supabase.from('event_check_ins').insert({
        event_id: tonightEvent.id,
        user_email: comp.email,
        user_name: comp.name,
        check_in_time: new Date().toISOString(),
        check_in_method: 'manual',
      });
      recordSignIn(supabase, {
        eventId: tonightEvent.id,
        name: comp.name,
        email: comp.email,
        signInType: 'comp',
        source: 'manual',
        checkedInBy: user?.id,
      });
      return comp;
    },
    onSuccess: (comp) => {
      queryClient.invalidateQueries({ queryKey: ['comps'] });
      queryClient.invalidateQueries({ queryKey: ['event-check-ins'] });
      showCheckInSuccess({ name: comp.name, sublabel: 'Comp · VIP' });
    },
  });

  const checkInVendorMutation = useMutation({
    mutationFn: async ({ id }) => {
      const { data: result, error } = await supabase.from('vendor_check_ins').update({
        status: 'checked_in',
        check_in_time: new Date().toISOString()
      }).eq('id', id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor-checkins'] });
      toast.success('Vendor checked in successfully');
    },
  });

  const checkInGuestMutation = useMutation({
    mutationFn: async ({ memberEmail, guestName }) => {
      const member = allMembers.find(m => m.created_by === memberEmail);

      if (!member) {
        throw new Error('Member not found');
      }

      // Atomic increment + limit check (race-safe). RPC throws if over limit.
      // Admins bypass the tier cap via p_force.
      const { error: rpcErr } = await supabase.rpc('increment_guests_used', {
        p_member_id: member.id,
        p_force: isAdmin(user),
      });
      if (rpcErr) throw new Error(rpcErr.message);

      const { error: insertErr } = await supabase.from('guest_entries').insert({
        event_id: tonightEvent.id,
        member_email: memberEmail,
        member_name: member.name || member.created_by,
        guest_name: guestName,
        check_in_time: new Date().toISOString(),
        status: 'checked_in'
      });
      if (insertErr) {
        await supabase.rpc('decrement_guests_used', { p_member_id: member.id });
        throw insertErr;
      }
      recordSignIn(supabase, {
        eventId: tonightEvent.id,
        name: guestName,
        signInType: 'member_guest',
        source: 'manual',
        checkedInBy: user?.id,
        guestOfMemberId: member.id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guest-entries'] });
      queryClient.invalidateQueries({ queryKey: ['all-members-for-checkin'] });
      queryClient.invalidateQueries({ queryKey: ['event-check-ins'] });
      toast.success('Guest checked in and pass deducted');
      showCheckInSuccess({ title: 'Guest checked in!', name: 'Guest', sublabel: 'Guest pass deducted' });
    },
    onError: (error) => {
      toast.error(error.message);
    }
  });

  // --- CRUD: Undo check-in ---
  const undoCheckInMutation = useMutation({
    mutationFn: async ({ userEmail, type, entityId }) => {
      const checkIn = eventCheckIns.find(c => c.user_email === userEmail);
      if (checkIn) {
        await supabase.from('event_check_ins').delete().eq('id', checkIn.id);
      }
      // Reset volunteer/comp status if applicable
      if (type === 'volunteer' && entityId) {
        await supabase.from('volunteers').update({ status: 'confirmed', check_in_time: null }).eq('id', entityId);
      }
      if (type === 'comp' && entityId) {
        await supabase.from('comps').update({ status: 'approved', check_in_time: null }).eq('id', entityId);
      }
      removeSignIn(supabase, {
        eventId: tonightEvent.id,
        email: userEmail,
        signInType: type === 'volunteer' ? 'volunteer' : type === 'comp' ? 'comp' : 'member',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event-check-ins'] });
      queryClient.invalidateQueries({ queryKey: ['volunteers'] });
      queryClient.invalidateQueries({ queryKey: ['comps'] });
      toast.success('Check-in undone');
    },
    onError: (error) => toast.error(`Undo failed: ${error.message}`),
  });

  // --- CRUD: Add volunteer quick-add ---
  const addVolunteerMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('volunteers').insert({
        ...data,
        event_id: tonightEvent.id,
        status: 'pending',
      }).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['volunteers'] });
      setShowAddVolunteer(false);
      setVolunteerForm({ name: "", email: "", phone: "", role: "", notes: "" });
      toast.success('Volunteer added');
    },
    onError: (error) => toast.error(`Failed to add volunteer: ${error.message}`),
  });

  // --- CRUD: Add comp quick-add ---
  const addCompMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('comps').insert({
        ...data,
        event_id: tonightEvent.id,
        status: 'pending',
      }).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comps'] });
      setShowAddComp(false);
      setCompForm({ name: "", email: "", phone: "", role: "VIP", notes: "" });
      toast.success('Comp added');
    },
    onError: (error) => toast.error(`Failed to add comp: ${error.message}`),
  });

  // --- CRUD: Delete volunteer/comp/RSVP ---
  const deleteVolunteerMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('volunteers').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['volunteers'] });
      toast.success('Volunteer removed');
    },
  });

  const deleteCompMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('comps').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comps'] });
      toast.success('Comp removed');
    },
  });

  const cancelRSVPMutation = useMutation({
    mutationFn: async (id) => {
      const { data: result, error } = await supabase.from('rsvps').update({ status: 'not_going' }).eq('id', id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rsvps'] });
      toast.success('RSVP cancelled');
    },
  });

  const deleteGuestEntryMutation = useMutation({
    mutationFn: async (guestId) => {
      const { data: guestEntries } = await supabase.from('guest_entries').select('*').eq('event_id', tonightEvent.id);
      const guest = guestEntries?.find(g => g.id === guestId);
      if (guest) {
        const member = allMembers.find(m => m.created_by === guest.member_email);
        if (member) {
          await supabase.rpc('decrement_guests_used', { p_member_id: member.id });
        }
      }
      const { error } = await supabase.from('guest_entries').delete().eq('id', guestId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guest-entries'] });
      queryClient.invalidateQueries({ queryKey: ['all-members-for-checkin'] });
      toast.success('Guest removed and pass restored');
    },
  });

  const checkInRSVPMutation = useMutation({
    mutationFn: async (rsvp) => {
      await supabase.from('event_check_ins').insert({
        event_id: tonightEvent.id,
        user_email: rsvp.user_email,
        user_name: rsvp.user_name,
        check_in_time: new Date().toISOString(),
        check_in_method: checkInMethod === 'pin' ? 'manual' : checkInMethod === 'qr' ? 'qr_code' : 'manual'
      });
      const memberRecord = allMembers.find((m) => m.created_by === rsvp.user_email);
      recordSignIn(supabase, {
        eventId: tonightEvent.id,
        memberId: memberRecord?.id || null,
        name: rsvp.user_name || rsvp.user_email,
        email: rsvp.user_email,
        signInType: 'member',
        source: checkInMethod === 'qr' ? 'qr_scan' : 'manual',
        checkedInBy: user?.id,
      });
      return rsvp;
    },
    onSuccess: (rsvp) => {
      queryClient.invalidateQueries({ queryKey: ['event-check-ins'] });
      queryClient.invalidateQueries({ queryKey: ['rsvps'] });
      toast.success('Member/Attendee checked in successfully');
      showCheckInSuccess({ name: rsvp.user_name || rsvp.user_email, sublabel: 'RSVP' });
      setPinInput("");

      // Send check-in confirmation email (non-blocking)
      if (rsvp.user_email) {
        supabase.functions.invoke('send-email', {
          body: {
            type: 'check_in_confirmation',
            data: {
              recipient_email: rsvp.user_email,
              user_name: rsvp.user_name || rsvp.user_email,
              event_title: tonightEvent?.title,
              check_in_time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
              app_url: window.location.origin
            }
          }
        }).catch(err => console.error('Failed to send check-in email:', err));
      }
    },
  });

  if (!user) {
    return null;
  }

  if (!tonightEvent) {
    return (
      <div className="min-h-screen p-6">
        <div className="max-w-4xl mx-auto">
          <Button
            variant="ghost"
            onClick={() => navigate(createPageUrl("StaffDashboard"))}
            className="text-[#727CFF] hover:text-white mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
          <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-12 text-center">
            <div className="w-16 h-16 rounded-2xl bg-white/[0.04] flex items-center justify-center mx-auto mb-5">
              <AlertCircle className="w-8 h-8 text-[#727CFF]" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-3">No Event Selected</h2>
            <p className="text-[#727CFF] mb-6">
              Please select an event as "Tonight's List" from Event Management
            </p>
            <Button
              onClick={() => navigate(createPageUrl("StaffEvents"))}
              className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
            >
              Go to Event Management
            </Button>
          </Card>
        </div>
      </div>
    );
  }

  const getMemberForEmail = (email) => {
    return allMembers.find(m => m.created_by === email);
  };

  const getMemberGuestsRemaining = (email) => {
    const member = allMembers.find(m => m.created_by === email);
    if (!member) return 0;
    const limit = GUEST_LIMITS[member.membership_tier] || 0;
    const used = member.guests_used_this_year || 0;
    return Math.max(0, limit - used);
  };

  const memberRsvps = rsvps.filter(r => {
    const member = getMemberForEmail(r.user_email);
    return member && member.membership_tier;
  });

  const eventbriteRsvps = rsvps.filter(r => {
    const member = getMemberForEmail(r.user_email);
    return !member || !member.membership_tier;
  });

  const handlePinCheckIn = () => {
    if (!pinInput || pinInput.length !== 5) {
      toast.error('Please enter a valid 5-digit PIN');
      return;
    }

    const rsvp = rsvps.find(r => r.pin === pinInput);
    if (rsvp) {
      checkInRSVPMutation.mutate(rsvp);
    } else {
      toast.error('Invalid PIN. Please try again.');
    }
  };

  const filterBySearch = (list, nameField, emailField = 'email') => {
    if (!searchQuery) return list;
    const query = searchQuery.toLowerCase();
    return list.filter(item =>
      item[nameField]?.toLowerCase().includes(query) ||
      item[emailField]?.toLowerCase().includes(query)
    );
  };

  // Common predicate: applies status/tier/role filters with reasonable
  // defaults for non-member rows (volunteers/comps/vendors).
  const checkedInEmails = React.useMemo(
    () => new Set(eventCheckIns.filter(c => !c.checked_out_at).map(c => (c.user_email || '').toLowerCase())),
    [eventCheckIns]
  );
  const applyChips = (item, { email, isCheckedIn, tier, role }) => {
    if (filterStatus === 'checked_in' && !isCheckedIn) return false;
    if (filterStatus === 'not_yet' && isCheckedIn) return false;
    if (filterTier !== 'all' && (tier || '').toLowerCase() !== filterTier) return false;
    if (filterRole !== 'all' && (role || 'member').toLowerCase() !== filterRole) return false;
    return true;
  };

  const filteredVolunteers = filterBySearch(volunteers, 'name').filter(v =>
    applyChips(v, {
      email: v.email,
      isCheckedIn: v.status === 'checked_in' || v.status === 'clocked_in',
      tier: null,
      role: 'volunteer',
    })
  );
  const filteredComps = filterBySearch(comps, 'name').filter(c =>
    applyChips(c, {
      email: c.email,
      isCheckedIn: c.status === 'checked_in',
      tier: null,
      role: 'member',
    })
  );
  const filteredMembers = filterBySearch(memberRsvps, 'user_name', 'user_email').filter(r => {
    const member = getMemberForEmail(r.user_email);
    return applyChips(r, {
      email: r.user_email,
      isCheckedIn: checkedInEmails.has((r.user_email || '').toLowerCase()),
      tier: member?.membership_tier,
      role: member?.role || 'member',
    });
  });
  const filteredEventbriteRSVPs = filterBySearch(eventbriteRsvps, 'user_name', 'user_email').filter(r =>
    applyChips(r, {
      email: r.user_email,
      isCheckedIn: checkedInEmails.has((r.user_email || '').toLowerCase()),
      tier: null,
      role: 'member',
    })
  );
  const filteredVendors = filterBySearch(vendorCheckIns, 'vendor_name', 'contact_person').filter(v =>
    applyChips(v, {
      email: v.contact_email,
      isCheckedIn: !!v.check_in_time,
      tier: null,
      role: 'member',
    })
  );

  return (
    <div className="min-h-screen pt-20 p-4 md:p-6">
      <div className="max-w-6xl mx-auto">
        <EventsSectionTabs />
        <div className="mb-8">
          <div className="flex items-center gap-4 mb-4">
            <div className="w-14 h-14 rounded-2xl bg-[#3210FC]/15 flex items-center justify-center">
              <CheckCircle className="w-7 h-7 text-[#727CFF]" />
            </div>
            <div>
              <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">STAFF PORTAL</p>
              <h1 className="d216-heading text-3xl font-bold text-white mb-2">Check-In Station</h1>
            </div>
          </div>
          <Card className="bg-gradient-to-br from-[#3210FC]/10 to-transparent border-white/[0.08] p-4 mb-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <h2 className="text-xl font-bold text-white mb-2">{tonightEvent.title}</h2>
                <div className="flex flex-wrap items-center gap-4 text-sm text-[#727CFF]">
                  <div className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    {format(new Date(tonightEvent.date), "MMM d, yyyy")}
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    {format(new Date(tonightEvent.date), "h:mm a")}
                  </div>
                  {tonightEvent.location && (
                    <div className="flex items-center gap-1">
                      <MapPin className="w-4 h-4" />
                      {tonightEvent.location}
                    </div>
                  )}
                </div>
              </div>
              {hasRole(user, 'manager') && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowCloseEvent(true)}
                  className="border-amber-500/30 text-amber-400 hover:text-amber-300 text-xs whitespace-nowrap flex-shrink-0"
                >
                  <ClipboardList className="w-3.5 h-3.5 mr-1.5" />
                  End-of-Night Summary
                </Button>
              )}
            </div>
          </Card>
        </div>

        <Tabs value={checkInMethod} onValueChange={setCheckInMethod} className="space-y-6">
          <TabsList className="bg-white/[0.04] border border-white/[0.06] rounded-xl p-1 grid w-full grid-cols-3">
            <TabsTrigger value="search" className="rounded-lg data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/40">
              <Search className="w-4 h-4 mr-2" />
              Search
            </TabsTrigger>
            <TabsTrigger value="pin" className="rounded-lg data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/40">
              <Hash className="w-4 h-4 mr-2" />
              PIN Entry
            </TabsTrigger>
            <TabsTrigger value="qr" className="rounded-lg data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/40">
              <QrCode className="w-4 h-4 mr-2" />
              QR Code
            </TabsTrigger>
          </TabsList>

          <TabsContent value="search" className="space-y-6 mt-6">
            {/* Admin Quick-Add Buttons */}
            {hasRole(user, 'manager') && (
              <div className="flex gap-2 flex-wrap">
                <Button onClick={() => setShowAddVolunteer(true)} size="sm" className="bg-purple-600 hover:bg-purple-700 text-white">
                  <Plus className="w-4 h-4 mr-1" /> Add Volunteer
                </Button>
                <Button onClick={() => setShowAddComp(true)} size="sm" className="bg-yellow-600 hover:bg-yellow-700 text-white">
                  <Plus className="w-4 h-4 mr-1" /> Add Comp
                </Button>
              </div>
            )}

            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-[#727CFF]" />
              <Input
                placeholder="Search by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-white/[0.05] border-white/[0.08] text-white placeholder:text-white/25 text-lg py-6"
              />
            </div>

            {/* Filter chips — same set as Members management */}
            <div className="flex gap-1.5 flex-wrap items-center">
              <span className="text-[10px] uppercase tracking-wider text-white/30 mr-1">Status</span>
              {[
                { key: "all", label: "All" },
                { key: "checked_in", label: `Checked In (${checkedInEmails.size})` },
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

            {filteredVolunteers.length > 0 && (
              <div>
                <h3 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
                  <Users className="w-5 h-5 text-purple-400" />
                  Volunteers ({filteredVolunteers.length})
                </h3>
                <div className="space-y-2">
                  {filteredVolunteers.map(volunteer => {
                    const isCheckedIn = volunteer.status === 'checked_in' || volunteer.status === 'clocked_in';
                    return (
                      <Card key={volunteer.id} className="bg-gradient-to-br from-purple-900/20 to-transparent border-purple-500/50 p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-semibold text-white">{volunteer.name}</p>
                            <p className="text-sm text-purple-300">{volunteer.email}</p>
                            <p className="text-xs text-purple-400">{volunteer.role || 'Volunteer'}</p>
                          </div>
                          <div className="flex gap-2">
                            {isCheckedIn && hasRole(user, 'manager') && (
                              <Button
                                onClick={() => {
                                  if (window.confirm('Undo check-in for this volunteer?')) {
                                    undoCheckInMutation.mutate({ userEmail: volunteer.email, type: 'volunteer', entityId: volunteer.id });
                                  }
                                }}
                                size="sm" variant="outline" className="border-orange-500/50 text-orange-400"
                              >
                                <Undo2 className="w-4 h-4" />
                              </Button>
                            )}
                            {hasRole(user, 'manager') && (
                              <Button
                                onClick={() => { if (window.confirm('Remove this volunteer?')) deleteVolunteerMutation.mutate(volunteer.id); }}
                                size="sm" variant="ghost" className="text-red-400 hover:text-red-300"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            )}
                            <Button
                              onClick={() => checkInVolunteerMutation.mutate({ id: volunteer.id, volunteer })}
                              disabled={isCheckedIn}
                              className={isCheckedIn ? 'bg-green-600' : 'bg-purple-600 hover:bg-purple-700'}
                            >
                              {isCheckedIn ? (
                                <><CheckCircle2 className="w-4 h-4 mr-2" />Checked In</>
                              ) : 'Check In'}
                            </Button>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            )}

            {filteredComps.length > 0 && (
              <div>
                <h3 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
                  <Gift className="w-5 h-5 text-yellow-400" />
                  Comps ({filteredComps.length})
                </h3>
                <div className="space-y-2">
                  {filteredComps.map(comp => {
                    const isCheckedIn = comp.status === 'checked_in';
                    return (
                      <Card key={comp.id} className="bg-gradient-to-br from-yellow-900/20 to-transparent border-yellow-500/50 p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-semibold text-white">{comp.name}</p>
                            <p className="text-sm text-yellow-300">{comp.email}</p>
                            {comp.role && <p className="text-xs text-yellow-400">{comp.role}</p>}
                          </div>
                          <div className="flex gap-2">
                            {isCheckedIn && hasRole(user, 'manager') && (
                              <Button
                                onClick={() => {
                                  if (window.confirm('Undo check-in for this comp?')) {
                                    undoCheckInMutation.mutate({ userEmail: comp.email, type: 'comp', entityId: comp.id });
                                  }
                                }}
                                size="sm" variant="outline" className="border-orange-500/50 text-orange-400"
                              >
                                <Undo2 className="w-4 h-4" />
                              </Button>
                            )}
                            {hasRole(user, 'manager') && (
                              <Button
                                onClick={() => { if (window.confirm('Remove this comp?')) deleteCompMutation.mutate(comp.id); }}
                                size="sm" variant="ghost" className="text-red-400 hover:text-red-300"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            )}
                            <Button
                              onClick={() => checkInCompMutation.mutate({ id: comp.id, comp })}
                              disabled={isCheckedIn}
                              className={isCheckedIn ? 'bg-green-600' : 'bg-yellow-600 hover:bg-yellow-700'}
                            >
                              {isCheckedIn ? (
                                <><CheckCircle2 className="w-4 h-4 mr-2" />Checked In</>
                              ) : 'Check In'}
                            </Button>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            )}

            {filteredMembers.length > 0 && (
              <div>
                <h3 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-blue-400" />
                  Members ({filteredMembers.length})
                </h3>
                <div className="space-y-2">
                  {filteredMembers.map(rsvp => {
                    const guestsRemaining = getMemberGuestsRemaining(rsvp.user_email);
                    const alreadyCheckedIn = eventCheckIns.some(c => c.user_email === rsvp.user_email);

                    return (
                      <Card key={rsvp.id} className="bg-gradient-to-br from-blue-900/20 to-transparent border-blue-500/50 p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <p className="font-semibold text-white">{rsvp.user_name}</p>
                            <p className="text-sm text-blue-300">{rsvp.user_email}</p>
                            {guestsRemaining > 0 && (
                              <p className="text-xs text-green-400 mt-1">
                                {guestsRemaining} guest pass{guestsRemaining !== 1 ? 'es' : ''} remaining
                              </p>
                            )}
                          </div>
                          <div className="flex gap-2">
                            {guestsRemaining > 0 && !alreadyCheckedIn && (
                              <Button
                                onClick={() => {
                                  const guestName = prompt('Enter guest name:');
                                  if (guestName) {
                                    checkInGuestMutation.mutate({
                                      memberEmail: rsvp.user_email,
                                      guestName
                                    });
                                  }
                                }}
                                variant="outline"
                                size="sm"
                                className="border-green-500/50 text-green-400"
                              >
                                + Guest
                              </Button>
                            )}
                            {alreadyCheckedIn && hasRole(user, 'manager') && (
                              <Button
                                onClick={() => {
                                  if (window.confirm('Undo check-in for this member?')) {
                                    undoCheckInMutation.mutate({ userEmail: rsvp.user_email, type: 'rsvp' });
                                  }
                                }}
                                size="sm" variant="outline" className="border-orange-500/50 text-orange-400"
                              >
                                <Undo2 className="w-4 h-4" />
                              </Button>
                            )}
                            {hasRole(user, 'manager') && (
                              <Button
                                onClick={() => { if (window.confirm('Cancel this RSVP?')) cancelRSVPMutation.mutate(rsvp.id); }}
                                size="sm" variant="ghost" className="text-red-400 hover:text-red-300"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            )}
                            <Button
                              onClick={() => checkInRSVPMutation.mutate(rsvp)}
                              disabled={alreadyCheckedIn}
                              className={alreadyCheckedIn ? 'bg-green-600' : 'bg-blue-600 hover:bg-blue-700'}
                            >
                              {alreadyCheckedIn ? (
                                <><CheckCircle2 className="w-4 h-4 mr-2" />Checked In</>
                              ) : 'Check In'}
                            </Button>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            )}

            {filteredEventbriteRSVPs.length > 0 && (
              <div>
                <h3 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
                  <Ticket className="w-5 h-5 text-orange-400" />
                  Eventbrite Tickets ({filteredEventbriteRSVPs.length})
                </h3>
                <div className="space-y-2">
                  {filteredEventbriteRSVPs.map(rsvp => {
                    const alreadyCheckedIn = eventCheckIns.some(c => c.user_email === rsvp.user_email);

                    return (
                      <Card key={rsvp.id} className="bg-gradient-to-br from-orange-900/20 to-transparent border-orange-500/50 p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-semibold text-white">{rsvp.user_name}</p>
                            <p className="text-sm text-orange-300">{rsvp.user_email}</p>
                          </div>
                          <div className="flex gap-2">
                            {alreadyCheckedIn && hasRole(user, 'manager') && (
                              <Button
                                onClick={() => {
                                  if (window.confirm('Undo check-in?')) {
                                    undoCheckInMutation.mutate({ userEmail: rsvp.user_email, type: 'rsvp' });
                                  }
                                }}
                                size="sm" variant="outline" className="border-orange-500/50 text-orange-400"
                              >
                                <Undo2 className="w-4 h-4" />
                              </Button>
                            )}
                            <Button
                              onClick={() => checkInRSVPMutation.mutate(rsvp)}
                              disabled={alreadyCheckedIn}
                              className={alreadyCheckedIn ? 'bg-green-600' : 'bg-orange-600 hover:bg-orange-700'}
                            >
                              {alreadyCheckedIn ? (
                                <><CheckCircle2 className="w-4 h-4 mr-2" />Checked In</>
                              ) : 'Check In'}
                            </Button>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            )}

            {tonightEvent.event_type === 'marquee' && filteredVendors.length > 0 && (
              <div>
                <h3 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
                  <Package className="w-5 h-5 text-cyan-400" />
                  Vendors ({filteredVendors.length})
                </h3>
                <div className="space-y-2">
                  {filteredVendors.map(vendor => (
                    <Card key={vendor.id} className="bg-gradient-to-br from-cyan-900/20 to-transparent border-cyan-500/50 p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-white">{vendor.vendor_name}</p>
                          <p className="text-sm text-cyan-300">{vendor.contact_person}</p>
                          {vendor.setup_location && <p className="text-xs text-cyan-400">{vendor.setup_location}</p>}
                        </div>
                        <Button
                          onClick={() => checkInVendorMutation.mutate({ id: vendor.id })}
                          disabled={vendor.status === 'checked_in' || vendor.status === 'setup_complete'}
                          className={vendor.status === 'checked_in' || vendor.status === 'setup_complete' ? 'bg-green-600' : 'bg-cyan-600 hover:bg-cyan-700'}
                        >
                          {vendor.status === 'checked_in' || vendor.status === 'setup_complete' ? (
                            <>
                              <CheckCircle2 className="w-4 h-4 mr-2" />
                              Checked In
                            </>
                          ) : (
                            'Check In'
                          )}
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {searchQuery && !filteredVolunteers.length && !filteredComps.length && !filteredMembers.length && !filteredEventbriteRSVPs.length && !filteredVendors.length && (
              <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-8 text-center">
                <AlertCircle className="w-12 h-12 text-[#727CFF] mx-auto mb-3" />
                <p className="text-white/80">No results found</p>
                <p className="text-[#727CFF] text-sm">Try searching by name or email</p>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="pin" className="space-y-6 mt-6">
            <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-8">
              <div className="text-center mb-6">
                <Hash className="w-16 h-16 text-[#3210FC] mx-auto mb-4" />
                <h2 className="text-2xl font-bold text-white mb-2">Enter PIN</h2>
                <p className="text-[#727CFF]">Guest should provide their 5-digit check-in PIN</p>
              </div>

              <div className="max-w-md mx-auto space-y-4">
                <Input
                  type="number"
                  placeholder="Enter 5-digit PIN"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  maxLength={5}
                  className="bg-white/[0.05] border-white/[0.08] text-white text-center text-3xl tracking-widest py-8"
                />
                <Button
                  onClick={handlePinCheckIn}
                  className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white text-lg py-6"
                >
                  <CheckCircle className="w-5 h-5 mr-2" />
                  Check In
                </Button>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="qr" className="space-y-6 mt-6">
            <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-8 text-center">
              <QrCode className="w-16 h-16 text-[#3210FC] mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-white mb-2">QR Code Scanner</h2>
              <p className="text-[#727CFF] mb-6">
                QR code scanning functionality would integrate here
              </p>
              <div className="bg-white/[0.04] rounded-lg p-6">
                <p className="text-white/80 text-sm">
                  In production, this would use device camera to scan QR codes from RSVPs
                </p>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Quick-Add Volunteer Dialog */}
      <Dialog open={showAddVolunteer} onOpenChange={setShowAddVolunteer}>
        <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-white text-2xl">Add Volunteer</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Name *</label>
              <Input value={volunteerForm.name} onChange={(e) => setVolunteerForm({...volunteerForm, name: e.target.value})} className="bg-white/[0.05] border-white/[0.08] text-white" placeholder="Full name" />
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Email *</label>
              <Input value={volunteerForm.email} onChange={(e) => setVolunteerForm({...volunteerForm, email: e.target.value})} className="bg-white/[0.05] border-white/[0.08] text-white" placeholder="email@example.com" />
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Phone</label>
              <Input value={volunteerForm.phone} onChange={(e) => setVolunteerForm({...volunteerForm, phone: e.target.value})} className="bg-white/[0.05] border-white/[0.08] text-white" />
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Role / Task</label>
              <Input value={volunteerForm.role} onChange={(e) => setVolunteerForm({...volunteerForm, role: e.target.value})} className="bg-white/[0.05] border-white/[0.08] text-white" placeholder="Door Greeter, Setup Crew, etc." />
            </div>
            <div className="flex gap-3 pt-4">
              <Button variant="outline" onClick={() => setShowAddVolunteer(false)} className="flex-1 border-white/[0.08] text-[#727CFF]">Cancel</Button>
              <Button
                onClick={() => addVolunteerMutation.mutate(volunteerForm)}
                disabled={!volunteerForm.name || !volunteerForm.email || addVolunteerMutation.isPending}
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-white"
              >
                {addVolunteerMutation.isPending ? 'Adding...' : 'Add Volunteer'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Quick-Add Comp Dialog */}
      <Dialog open={showAddComp} onOpenChange={setShowAddComp}>
        <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-white text-2xl">Add Comp</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Name *</label>
              <Input value={compForm.name} onChange={(e) => setCompForm({...compForm, name: e.target.value})} className="bg-white/[0.05] border-white/[0.08] text-white" placeholder="Full name" />
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Email</label>
              <Input value={compForm.email} onChange={(e) => setCompForm({...compForm, email: e.target.value})} className="bg-white/[0.05] border-white/[0.08] text-white" />
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Reason / Role</label>
              <Select value={compForm.role} onValueChange={(v) => setCompForm({...compForm, role: v})}>
                <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="VIP">VIP</SelectItem>
                  <SelectItem value="Press">Press</SelectItem>
                  <SelectItem value="Partner">Partner</SelectItem>
                  <SelectItem value="Speaker">Speaker</SelectItem>
                  <SelectItem value="Sponsor">Sponsor</SelectItem>
                  <SelectItem value="Staff">Staff</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Notes</label>
              <Input value={compForm.notes} onChange={(e) => setCompForm({...compForm, notes: e.target.value})} className="bg-white/[0.05] border-white/[0.08] text-white" />
            </div>
            <div className="flex gap-3 pt-4">
              <Button variant="outline" onClick={() => setShowAddComp(false)} className="flex-1 border-white/[0.08] text-[#727CFF]">Cancel</Button>
              <Button
                onClick={() => addCompMutation.mutate(compForm)}
                disabled={!compForm.name || addCompMutation.isPending}
                className="flex-1 bg-yellow-600 hover:bg-yellow-700 text-white"
              >
                {addCompMutation.isPending ? 'Adding...' : 'Add Comp'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* End-of-Night Summary Dialog */}
      <Dialog open={showCloseEvent} onOpenChange={setShowCloseEvent}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white text-xl flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-amber-400" />
              End-of-Night Summary
            </DialogTitle>
          </DialogHeader>
          {(() => {
            const membersIn = eventCheckIns.filter((c) => !c.checked_out_at).length;
            const volunteersIn = volunteers.filter((v) => v.status === 'checked_in').length;
            const compsIn = comps.filter((c) => c.status === 'checked_in').length;
            const totalIn = membersIn + volunteersIn + compsIn;
            const noShows = rsvps.filter(
              (r) => !eventCheckIns.some((c) => (c.user_email || '').toLowerCase() === (r.user_email || '').toLowerCase())
            ).length;
            const hourCounts = {};
            eventCheckIns.forEach((c) => {
              if (!c.check_in_time) return;
              const h = new Date(c.check_in_time).getHours();
              hourCounts[h] = (hourCounts[h] || 0) + 1;
            });
            const peakEntry = Object.entries(hourCounts).sort(([, a], [, b]) => b - a)[0];
            const peakHour = peakEntry
              ? `${parseInt(peakEntry[0]) % 12 || 12}${parseInt(peakEntry[0]) < 12 ? 'am' : 'pm'}`
              : 'N/A';

            const summaryText = [
              `D216 Event Summary — ${tonightEvent.title}`,
              `Date: ${format(new Date(tonightEvent.date), 'EEEE, MMMM d, yyyy')}`,
              '',
              `Total Attended: ${totalIn}`,
              `  Members:    ${membersIn}`,
              `  Volunteers: ${volunteersIn}`,
              `  Comps:      ${compsIn}`,
              '',
              `No-shows: ${noShows}`,
              `Peak check-in hour: ${peakHour}`,
              '',
              `Generated by D216 Staff Portal`,
            ].join('\n');

            const handleCopy = () => {
              navigator.clipboard.writeText(summaryText).then(() => {
                setSummaryCopied(true);
                setTimeout(() => setSummaryCopied(false), 2000);
              });
            };

            return (
              <div className="space-y-4 pt-2">
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: 'Members', value: membersIn, color: 'text-blue-400' },
                    { label: 'Volunteers', value: volunteersIn, color: 'text-emerald-400' },
                    { label: 'Comps', value: compsIn, color: 'text-amber-400' },
                    { label: 'No-shows', value: noShows, color: 'text-red-400' },
                  ].map(({ label, value, color }) => (
                    <div key={label} className="bg-white/[0.04] rounded-xl p-3 text-center">
                      <p className={`text-2xl font-bold ${color}`}>{value}</p>
                      <p className="text-white/50 text-xs mt-0.5">{label}</p>
                    </div>
                  ))}
                </div>
                <div className="bg-white/[0.04] rounded-xl p-3 flex justify-between items-center">
                  <span className="text-white/60 text-sm">Total Attended</span>
                  <span className="text-white font-bold text-xl">{totalIn}</span>
                </div>
                <div className="bg-white/[0.04] rounded-xl p-3 flex justify-between items-center">
                  <span className="text-white/60 text-sm">Peak check-in hour</span>
                  <span className="text-white font-semibold">{peakHour}</span>
                </div>
                <div className="bg-black/20 rounded-xl p-3 font-mono text-xs text-white/60 whitespace-pre leading-relaxed max-h-40 overflow-y-auto">
                  {summaryText}
                </div>
                <Button
                  onClick={handleCopy}
                  className={`w-full ${summaryCopied ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-[#3210FC] hover:bg-[#3210FC]/90'} text-white`}
                >
                  {summaryCopied ? <><Check className="w-4 h-4 mr-2" />Copied!</> : <><Copy className="w-4 h-4 mr-2" />Copy Summary</>}
                </Button>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
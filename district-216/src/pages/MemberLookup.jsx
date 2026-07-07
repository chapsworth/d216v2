import React, { useState, useEffect } from "react";
import { supabase } from "@/api/supabaseClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Loader2, QrCode, Ticket, CalendarDays, UserPlus, ChevronRight, Shield, Clock, CheckCircle } from "lucide-react";
import QRCode from "qrcode";
import { format } from "date-fns";

export default function MemberLookup() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [lookupDone, setLookupDone] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState(null);
  const [guestName, setGuestName] = useState("");
  const [selectedEventId, setSelectedEventId] = useState(null);
  const queryClient = useQueryClient();

  // ── Member lookup ──
  const { data: member, isLoading: memberLoading, refetch: refetchMember } = useQuery({
    queryKey: ["member-lookup", email.toLowerCase().trim()],
    queryFn: async () => {
      const emailLc = email.toLowerCase().trim();
      const { data, error } = await supabase
        .from("members")
        .select("*")
        .or(`email.ilike.${emailLc},created_by.ilike.${emailLc}`)
        .limit(1);
      if (error) throw error;
      const m = data?.[0];
      if (m) return m;
      // Fallback: check RSVPs for this email (non-members who bought tickets)
      const { data: rsvpData } = await supabase
        .from("rsvps")
        .select("user_name, user_email")
        .ilike("user_email", emailLc)
        .limit(1);
      if (rsvpData?.[0]) {
        return { email: rsvpData[0].user_email, full_name: rsvpData[0].user_name, membership_tier: null, guests_remaining: 0, _guest: true };
      }
      return null;
    },
    enabled: false,
  });

  // ── All RSVPs for this email ──
  const { data: rsvps = [] } = useQuery({
    queryKey: ["member-rsvps", email.toLowerCase().trim()],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("rsvps")
        .select("*")
        .ilike("user_email", email.toLowerCase().trim());
      if (error) throw error;
      return data || [];
    },
    enabled: lookupDone && !!member,
  });

  // ── All events (for joining with RSVPs) ──
  const { data: events = [] } = useQuery({
    queryKey: ["all-events-lookup"],
    queryFn: async () => {
      const { data, error } = await supabase.from("events").select("id, title, date, end_date, location, image_url, event_type").order("date", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: lookupDone && !!member,
  });

  // ── Check-in history ──
  const { data: checkIns = [] } = useQuery({
    queryKey: ["member-checkins", email.toLowerCase().trim()],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("event_check_ins")
        .select("*")
        .ilike("user_email", email.toLowerCase().trim());
      if (error) throw error;
      return data || [];
    },
    enabled: lookupDone && !!member,
  });

  // ── Generate QR code when member is found ──
  useEffect(() => {
    if (!member) { setQrDataUrl(null); return; }
    const payload = JSON.stringify({ email: member.email || email.trim(), name: member.full_name || member.name || fullName.trim() });
    QRCode.toDataURL(payload, { width: 280, margin: 2, color: { dark: "#FFFFFF", light: "#0a0a1a" } })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [member]);

  // ── Add guest mutation ──
  const addGuestMutation = useMutation({
    mutationFn: async ({ eventId, guestFullName }) => {
      if (!member) throw new Error("No member found");
      if ((member.guests_remaining || 0) <= 0) throw new Error("No guest passes remaining");
      const pin = String(Math.floor(10000 + Math.random() * 90000));
      const { error: e1 } = await supabase.from("rsvps").insert({
        event_id: eventId,
        user_email: email.toLowerCase().trim(),
        user_name: guestFullName,
        status: "going",
        guest_count: 0,
        pin,
        check_in_code: `GUEST-${Date.now()}`,
      });
      if (e1) throw e1;
      const { error: e2 } = await supabase.from("guest_entries").insert({
        event_id: eventId,
        member_email: email.toLowerCase().trim(),
        member_name: member.full_name || member.name || fullName.trim(),
        guest_name: guestFullName,
        status: "pending",
      });
      if (e2) throw e2;
      if (!member._guest) {
        await supabase.from("members").update({ guests_remaining: (member.guests_remaining || 0) - 1 }).eq("id", member.id);
      }
    },
    onSuccess: () => {
      setGuestName("");
      setSelectedEventId(null);
      queryClient.invalidateQueries({ queryKey: ["member-rsvps"] });
      queryClient.invalidateQueries({ queryKey: ["member-lookup"] });
      refetchMember();
    },
  });

  const handleLookup = (e) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) return;
    setLookupDone(true);
    refetchMember();
  };

  const handleReset = () => {
    setFullName("");
    setEmail("");
    setLookupDone(false);
    setQrDataUrl(null);
    setGuestName("");
    setSelectedEventId(null);
  };

  // Split events into upcoming vs past
  const now = new Date();
  const eventMap = Object.fromEntries(events.map(ev => [ev.id, ev]));
  const rsvpEvents = rsvps.map(r => ({ ...r, event: eventMap[r.event_id] })).filter(r => r.event);
  const upcoming = rsvpEvents.filter(r => new Date(r.event.date) >= now).sort((a, b) => new Date(a.event.date) - new Date(b.event.date));
  const past = rsvpEvents.filter(r => new Date(r.event.date) < now).sort((a, b) => new Date(b.event.date) - new Date(a.event.date));

  const checkedInEventIds = new Set(checkIns.map(c => c.event_id));

  const tierLabels = { online: "Online", tdh: "The District House", marquee: "Marquee", business: "Business" };
  const tierColors = { online: "bg-blue-500/20 text-blue-400", tdh: "bg-purple-500/20 text-purple-400", marquee: "bg-amber-500/20 text-amber-400", business: "bg-emerald-500/20 text-emerald-400" };

  return (
    <div className="min-h-screen bg-[#0a0a1a] text-white">
      <div className="max-w-lg mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/30 rounded-full px-4 py-2 mb-4">
            <Shield className="w-4 h-4 text-indigo-400" />
            <span className="text-indigo-300 text-sm font-medium">Member Portal</span>
          </div>
          <h1 className="text-2xl font-bold mb-2">District 216</h1>
          <p className="text-slate-400 text-sm">Look up your membership, view your QR code & PIN, and manage guests.</p>
        </div>

        {/* Lookup Form */}
        {!lookupDone || !member ? (
          <Card className="bg-[#12122a] border-indigo-500/20 p-6">
            <form onSubmit={handleLookup} className="space-y-4">
              <div>
                <label className="text-sm text-slate-400 mb-1 block">Full Name</label>
                <Input
                  placeholder="Your full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="bg-[#0a0a1a] border-slate-700 text-white"
                  required
                />
              </div>
              <div>
                <label className="text-sm text-slate-400 mb-1 block">Email Address</label>
                <Input
                  type="email"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="bg-[#0a0a1a] border-slate-700 text-white"
                  required
                />
              </div>
              <Button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700" disabled={memberLoading}>
                {memberLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Search className="w-4 h-4 mr-2" />}
                Look Up My Membership
              </Button>
            </form>

            {lookupDone && !member && !memberLoading && (
              <div className="mt-4 p-4 bg-red-500/10 border border-red-500/30 rounded-lg text-center">
                <p className="text-red-400 text-sm">No membership or tickets found for this email.</p>
                <p className="text-slate-500 text-xs mt-1">Make sure you're using the email you registered with.</p>
              </div>
            )}
          </Card>
        ) : (
          <>
            {/* Member Card */}
            <Card className="bg-[#12122a] border-indigo-500/20 p-6 mb-4">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h2 className="text-lg font-bold">{member.full_name || member.name || fullName}</h2>
                  <p className="text-slate-400 text-sm">{member.email || email}</p>
                </div>
                {member.membership_tier && (
                  <span className={`text-xs font-bold px-3 py-1 rounded-full uppercase ${tierColors[member.membership_tier] || "bg-slate-500/20 text-slate-400"}`}>
                    {tierLabels[member.membership_tier] || member.membership_tier}
                  </span>
                )}
              </div>

              {member.membership_tier && (
                <div className="flex gap-4 text-center">
                  <div className="flex-1 bg-[#0a0a1a] rounded-lg p-3">
                    <p className="text-xl font-bold text-indigo-400">{member.guests_remaining || 0}</p>
                    <p className="text-[10px] text-slate-500 uppercase tracking-wide">Guest Passes Left</p>
                  </div>
                  <div className="flex-1 bg-[#0a0a1a] rounded-lg p-3">
                    <p className="text-xl font-bold text-purple-400">{rsvps.length}</p>
                    <p className="text-[10px] text-slate-500 uppercase tracking-wide">Events RSVPd</p>
                  </div>
                  <div className="flex-1 bg-[#0a0a1a] rounded-lg p-3">
                    <p className="text-xl font-bold text-emerald-400">{checkIns.length}</p>
                    <p className="text-[10px] text-slate-500 uppercase tracking-wide">Events Attended</p>
                  </div>
                </div>
              )}
            </Card>

            {/* QR Code + Active PINs */}
            <Card className="bg-[#12122a] border-indigo-500/20 p-6 mb-4">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <QrCode className="w-4 h-4 text-indigo-400" />
                Your Check-In QR Code
              </h3>
              {qrDataUrl && (
                <div className="flex justify-center mb-4">
                  <div className="bg-[#0a0a1a] p-3 rounded-xl border border-slate-700">
                    <img src={qrDataUrl} alt="QR Code" className="w-56 h-56" />
                  </div>
                </div>
              )}
              <p className="text-center text-slate-500 text-xs mb-4">Show this QR code to staff at the door for quick check-in.</p>

              {upcoming.length > 0 && (
                <div>
                  <p className="text-xs text-slate-400 font-semibold uppercase tracking-wide mb-2">Your PINs for Upcoming Events</p>
                  {upcoming.map(r => (
                    <div key={r.id} className="flex items-center justify-between bg-[#0a0a1a] rounded-lg p-3 mb-2 border border-slate-800">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{r.event.title}</p>
                        <p className="text-[10px] text-slate-500">{format(new Date(r.event.date), "MMM d, yyyy · h:mm a")}</p>
                      </div>
                      {r.pin && (
                        <div className="bg-indigo-600/20 rounded-lg px-3 py-1.5 ml-3">
                          <p className="text-[10px] text-indigo-300 uppercase tracking-wide">PIN</p>
                          <p className="text-lg font-mono font-bold text-indigo-400">{r.pin}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Add Guest */}
            {(member.guests_remaining || 0) > 0 && upcoming.length > 0 && (
              <Card className="bg-[#12122a] border-indigo-500/20 p-6 mb-4">
                <h3 className="font-semibold mb-3 flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-purple-400" />
                  Add a Guest
                </h3>
                <p className="text-xs text-slate-400 mb-3">
                  You have <span className="text-purple-400 font-bold">{member.guests_remaining}</span> guest pass{member.guests_remaining !== 1 ? "es" : ""} remaining.
                </p>
                <div className="space-y-3">
                  <Input
                    placeholder="Guest's full name"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    className="bg-[#0a0a1a] border-slate-700 text-white"
                  />
                  <div>
                    <label className="text-xs text-slate-400 mb-1 block">Select Event</label>
                    <div className="space-y-1">
                      {upcoming.map(r => (
                        <button
                          key={r.event.id}
                          onClick={() => setSelectedEventId(r.event.id)}
                          className={`w-full text-left p-2 rounded-lg text-sm border transition ${
                            selectedEventId === r.event.id
                              ? "border-purple-500 bg-purple-500/10"
                              : "border-slate-800 bg-[#0a0a1a] hover:border-slate-600"
                          }`}
                        >
                          <span className="font-medium">{r.event.title}</span>
                          <span className="text-slate-500 text-xs ml-2">{format(new Date(r.event.date), "MMM d")}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <Button
                    className="w-full bg-purple-600 hover:bg-purple-700"
                    disabled={!guestName.trim() || !selectedEventId || addGuestMutation.isPending}
                    onClick={() => addGuestMutation.mutate({ eventId: selectedEventId, guestFullName: guestName.trim() })}
                  >
                    {addGuestMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <UserPlus className="w-4 h-4 mr-2" />}
                    Add Guest
                  </Button>
                  {addGuestMutation.isSuccess && (
                    <p className="text-emerald-400 text-xs text-center">Guest added to the list!</p>
                  )}
                  {addGuestMutation.isError && (
                    <p className="text-red-400 text-xs text-center">{addGuestMutation.error?.message}</p>
                  )}
                </div>
              </Card>
            )}

            {/* Upcoming Events */}
            {upcoming.length > 0 && (
              <Card className="bg-[#12122a] border-indigo-500/20 p-6 mb-4">
                <h3 className="font-semibold mb-3 flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-emerald-400" />
                  Upcoming Events
                </h3>
                {upcoming.map(r => {
                  const isCheckedIn = checkedInEventIds.has(r.event.id);
                  return (
                    <div key={r.id} className="flex items-center gap-3 p-3 bg-[#0a0a1a] rounded-lg mb-2 border border-slate-800">
                      {r.event.image_url && (
                        <img src={r.event.image_url} alt="" className="w-12 h-12 rounded-lg object-cover flex-shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{r.event.title}</p>
                        <p className="text-[10px] text-slate-500">{format(new Date(r.event.date), "EEEE, MMM d · h:mm a")}</p>
                        {r.event.location && <p className="text-[10px] text-slate-600 truncate">{r.event.location}</p>}
                      </div>
                      <div className="flex-shrink-0">
                        {isCheckedIn ? (
                          <span className="text-[10px] text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded-full flex items-center gap-1">
                            <CheckCircle className="w-3 h-3" /> In
                          </span>
                        ) : (
                          <span className="text-[10px] text-indigo-400 bg-indigo-400/10 px-2 py-1 rounded-full">
                            {r.status === "going" ? "Going" : r.status}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </Card>
            )}

            {/* Past Events */}
            {past.length > 0 && (
              <Card className="bg-[#12122a] border-indigo-500/20 p-6 mb-4">
                <h3 className="font-semibold mb-3 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-slate-400" />
                  Past Events ({past.length})
                </h3>
                {past.slice(0, 10).map(r => {
                  const attended = checkedInEventIds.has(r.event.id);
                  return (
                    <div key={r.id} className="flex items-center gap-3 p-2.5 rounded-lg mb-1.5 border border-slate-800/50 bg-[#0a0a1a]/50">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-slate-300 truncate">{r.event.title}</p>
                        <p className="text-[10px] text-slate-600">{format(new Date(r.event.date), "MMM d, yyyy")}</p>
                      </div>
                      {attended && (
                        <span className="text-[10px] text-emerald-500 flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" /> Attended
                        </span>
                      )}
                    </div>
                  );
                })}
                {past.length > 10 && <p className="text-slate-600 text-xs text-center mt-2">+ {past.length - 10} more events</p>}
              </Card>
            )}

            {/* No events at all */}
            {rsvps.length === 0 && (
              <Card className="bg-[#12122a] border-slate-700 p-6 text-center">
                <Ticket className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-slate-400 text-sm">No event tickets or RSVPs found.</p>
                <p className="text-slate-600 text-xs mt-1">Check back after purchasing tickets or RSVPing to an event.</p>
              </Card>
            )}

            {/* Change member button */}
            <button onClick={handleReset} className="w-full text-center text-slate-500 text-xs mt-4 hover:text-slate-300 transition">
              Not you? Look up a different member →
            </button>
          </>
        )}
      </div>
    </div>
  );
}

import React, { useState, useEffect } from "react";
import { supabase } from "@/api/supabaseClient";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckCircle, Search, Loader2, UserCheck, ExternalLink } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

export default function EventCheckInKiosk() {
  const [searchQuery, setSearchQuery] = useState("");
  const [showSuccess, setShowSuccess] = useState(false);
  const [lastCheckedIn, setLastCheckedIn] = useState(null);
  const [kioskUnlocked, setKioskUnlocked] = useState(false);
  const [kioskPin, setKioskPin] = useState("");
  const queryClient = useQueryClient();

  const urlParams = new URLSearchParams(window.location.search);
  const eventId = urlParams.get('eventId');

  // Kiosk PIN is configured via app_settings.setting_key='kiosk_pin'.
  // We deliberately do NOT support a `?pin=` URL bypass: anyone could read
  // it from browser history or shared links.
  const { data: kioskPinValue } = useQuery({
    queryKey: ['app-setting', 'kiosk_pin'],
    queryFn: async () => {
      const { data } = await supabase
        .from('app_settings')
        .select('setting_value')
        .eq('setting_key', 'kiosk_pin')
        .maybeSingle();
      return data?.setting_value || null;
    },
    staleTime: 60_000,
  });

  const { data: event } = useQuery({
    queryKey: ['event', eventId],
    queryFn: async () => {
      const { data } = await supabase.from('events').select('*');
      const events = data || [];
      return events.find(e => e.id === eventId);
    },
    enabled: !!eventId,
  });

  const { data: rsvps } = useQuery({
    queryKey: ['rsvps', eventId],
    queryFn: async () => {
      const { data } = await supabase.from('rsvps').select('*').eq('event_id', eventId).eq('status', 'going');
      return data || [];
    },
    initialData: [],
    enabled: !!eventId,
  });

  const { data: checkIns } = useQuery({
    queryKey: ['check-ins', eventId],
    queryFn: async () => {
      const { data } = await supabase.from('event_check_ins').select('*').eq('event_id', eventId).is('checked_out_at', null);
      return data || [];
    },
    initialData: [],
    enabled: !!eventId,
  });

  const checkInMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('event_check_ins').insert(data).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['check-ins'] });
      setLastCheckedIn(data);
      setShowSuccess(true);
      setSearchQuery("");
      toast.success('Checked in successfully!');
      setTimeout(() => setShowSuccess(false), 3000);

      // Send check-in confirmation email (non-blocking)
      if (data.user_email) {
        supabase.functions.invoke('send-email', {
          body: {
            type: 'check_in_confirmation',
            data: {
              recipient_email: data.user_email,
              user_name: data.user_name || data.user_email,
              event_title: event?.title,
              check_in_time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
              app_url: window.location.origin
            }
          }
        }).catch(err => console.error('Failed to send check-in email:', err));
      }
    },
  });

  const filteredAttendees = rsvps.filter(r => 
    r.user_email?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCheckIn = (rsvp) => {
    const alreadyCheckedIn = checkIns.some(ci => ci.user_email === rsvp.user_email);
    if (alreadyCheckedIn) {
      toast.error('Already checked in!');
      return;
    }

    checkInMutation.mutate({
      event_id: eventId,
      user_email: rsvp.user_email,
      user_name: rsvp.user_name || rsvp.user_email,
      check_in_time: new Date().toISOString(),
      check_in_method: 'kiosk'
    });
  };

  // Kiosk PIN protection — require the configured PIN to unlock.
  useEffect(() => {
    // Auto-unlock only if no PIN is configured at all (open-kiosk mode).
    if (kioskPinValue === null) setKioskUnlocked(true);
  }, [kioskPinValue]);

  // Realtime: keep RSVPs and check-ins fresh without polling so new ticket
  // purchases appear instantly on the kiosk.
  useEffect(() => {
    if (!event?.id) return;
    const channel = supabase
      .channel(`kiosk-${event.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rsvps", filter: `event_id=eq.${event.id}` },
        () => queryClient.invalidateQueries({ queryKey: ["rsvps", event.id] })
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "event_check_ins", filter: `event_id=eq.${event.id}` },
        () => queryClient.invalidateQueries({ queryKey: ["check-ins", event.id] })
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [event?.id, queryClient]);

  if (!kioskUnlocked) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#0f0a2e] to-[#3210FC]/20 flex items-center justify-center p-4">
        <Card className="d216-glass rounded-2xl p-8 max-w-sm w-full text-center">
          <UserCheck className="w-16 h-16 text-[#727CFF] mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">Kiosk Mode</h2>
          <p className="text-[#727CFF] text-sm mb-6">Enter the kiosk PIN to unlock check-in</p>
          <Input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={kioskPin}
            onChange={(e) => setKioskPin(e.target.value.replace(/\D/g, ''))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && kioskPinValue && kioskPin === kioskPinValue) setKioskUnlocked(true);
              else if (e.key === 'Enter') toast.error('Incorrect PIN');
            }}
            className="bg-white/[0.05] border-white/[0.08] text-white text-center text-2xl tracking-[0.5em] mb-4"
            placeholder="••••"
            autoFocus
          />
          <Button
            onClick={() => (kioskPinValue && kioskPin === kioskPinValue) ? setKioskUnlocked(true) : toast.error('Incorrect PIN')}
            className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
          >
            Unlock Kiosk
          </Button>
        </Card>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-12 h-12 text-[#3210FC] animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0f0a2e] to-[#3210FC]/20 flex items-center justify-center p-4">
      <AnimatePresence mode="wait">
        {showSuccess ? (
          <motion.div
            key="success"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            className="text-center"
          >
            <motion.div
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 0.5 }}
            >
              <CheckCircle className="w-32 h-32 text-green-400 mx-auto mb-6" />
            </motion.div>
            <h2 className="text-4xl font-bold text-white mb-2">Welcome!</h2>
            <p className="text-2xl text-[#727CFF]">You're checked in</p>
          </motion.div>
        ) : (
          <motion.div
            key="form"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full max-w-2xl"
          >
            <Card className="bg-[#0f0a2e]/90 backdrop-blur-sm border-white/[0.08] p-8">
              <div className="text-center mb-8">
                <UserCheck className="w-16 h-16 text-[#3210FC] mx-auto mb-4" />
                <h1 className="text-3xl font-bold text-white mb-2">{event.title}</h1>
                <p className="text-[#727CFF]">Check-In Kiosk</p>
                {(event.eventbrite_url || event.humanitix_url || event.ticket_url) && (
                  <a
                    href={event.eventbrite_url || event.humanitix_url || event.ticket_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 text-sm"
                  >
                    <ExternalLink className="w-4 h-4" />
                    No ticket? Buy one now
                  </a>
                )}
              </div>

              <div className="mb-6">
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-6 h-6 text-[#727CFF]" />
                  <Input
                    placeholder="Enter your email to check in..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-14 h-16 text-lg bg-white/[0.05] border-white/[0.08] text-white placeholder:text-white/25"
                    autoFocus
                  />
                </div>
              </div>

              <div className="space-y-3 max-h-96 overflow-y-auto">
                {searchQuery && filteredAttendees.map((attendee) => {
                  const isCheckedIn = checkIns.some(ci => ci.user_email === attendee.user_email);
                  return (
                    <motion.div
                      key={attendee.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                    >
                      <Button
                        onClick={() => handleCheckIn(attendee)}
                        disabled={isCheckedIn || checkInMutation.isPending}
                        className={`w-full h-20 text-lg justify-between ${
                          isCheckedIn 
                            ? 'bg-green-600/20 border-green-600/50' 
                            : 'bg-[#3210FC] hover:bg-[#3210FC]/90'
                        } text-white`}
                        variant={isCheckedIn ? "outline" : "default"}
                      >
                        <span>{attendee.user_email}</span>
                        {isCheckedIn && <CheckCircle className="w-6 h-6" />}
                      </Button>
                    </motion.div>
                  );
                })}
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
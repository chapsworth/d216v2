import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar, Users, MapPin, Plus, Search } from "lucide-react";
import { format } from "date-fns";
import EventCard from "../components/events/EventCard";
import EventDetailsModal from "../components/events/EventDetailsModal";
import EventFormModal from "../components/events/EventFormModal";
import { toast } from "sonner";
import { createPageUrl } from "@/utils";
import { EventGridSkeleton } from "@/components/shared/Skeletons";
import { Input } from "@/components/ui/input";

export default function Events() {
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const queryClient = useQueryClient();

  const { user } = useAuth();

  const { data: events, isLoading } = useQuery({
    queryKey: ['events'],
    queryFn: async () => {
      const { data } = await supabase.from('events').select('*').order('date', { ascending: false }).limit(100);
      return data || [];
    },
    initialData: [],
  });

  const { data: allRsvps } = useQuery({
    queryKey: ['all-rsvps'],
    queryFn: async () => {
      const { data } = await supabase.from('rsvps').select('*').eq('user_email', user?.email);
      return data || [];
    },
    initialData: [],
    enabled: !!user,
  });

  const isAdmin = user?.role === 'admin';

  const rsvpMutation = useMutation({
    mutationFn: async ({ eventId, status }) => {
      const existingRsvp = allRsvps.find(r => r.event_id === eventId);
      
      if (existingRsvp) {
        const { data } = await supabase.from('rsvps').update({ status }).eq('id', existingRsvp.id).select().single();
        return data;
      } else {
        const event = events.find(e => e.id === eventId);
        const checkInCode = `${eventId}-${user.email}-${Date.now()}`.replace(/[^a-zA-Z0-9]/g, '');
        const pin = Math.floor(10000 + Math.random() * 90000).toString();
        
        const { data: rsvp } = await supabase.from('rsvps').insert({
          event_id: eventId,
          user_email: user.email,
          user_name: user.full_name,
          status,
          check_in_code: checkInCode,
          pin: pin
        }).select().single();

        // Send RSVP confirmation email
        if (status === 'going' && event) {
          try {
            const eventDate = format(new Date(event.date), "EEEE, MMMM d, yyyy");
            const eventTime = format(new Date(event.date), "h:mm a");
            await supabase.functions.invoke('send-email', {
              body: {
                type: 'rsvp_confirmation',
                data: {
                  recipient_email: user.email,
                  user_name: user.full_name,
                  event_title: event.title,
                  event_date: `${eventDate} at ${eventTime}`,
                  event_location: event.location,
                  pin: pin,
                  app_url: window.location.origin + createPageUrl('Events')
                }
              }
            });
          } catch (emailError) {
            console.error('Failed to send email:', emailError);
          }
        }

        return rsvp;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-rsvps'] });
      queryClient.invalidateQueries({ queryKey: ['rsvps'] });
      toast.success('RSVP confirmed!');
    },
  });

  const now = new Date();
  
  const filteredEvents = events.filter(e => {
    if (searchTerm) {
      const search = searchTerm.toLowerCase();
      if (!e.title?.toLowerCase().includes(search) && 
          !e.description?.toLowerCase().includes(search) &&
          !e.location?.toLowerCase().includes(search)) {
        return false;
      }
    }
    if (categoryFilter !== "all" && e.category !== categoryFilter) {
      return false;
    }
    return true;
  });

  const upcomingEvents = filteredEvents.filter(e => new Date(e.date) >= now);
  const pastEvents = filteredEvents.filter(e => new Date(e.date) < now);

  const myEvents = upcomingEvents.filter(event => 
    allRsvps.some(rsvp => rsvp.event_id === event.id && rsvp.status === 'going')
  );

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <EventGridSkeleton count={8} />
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 md:p-6 lg:p-8 pt-8 d216-page-bottom">
      <div className="max-w-7xl mx-auto">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-10">
          <div>
            <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">Discover</p>
            <h1 className="d216-heading text-4xl font-bold text-white">Events</h1>
            <p className="text-white/40 mt-1.5 text-[15px]">Discover and join our community gatherings</p>
          </div>
          {isAdmin && (
            <button 
              onClick={() => setShowCreateForm(true)}
              className="d216-btn-primary text-white px-5 py-2.5 rounded-xl text-sm font-medium inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Create Event
            </button>
          )}
        </div>

        {/* Search & Filters */}
        <div className="space-y-4 mb-8">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-white/30" />
            <Input
              placeholder="Search events by title, description, or location..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-11 h-12 bg-white/[0.04] border-white/[0.08] text-white placeholder:text-white/25 rounded-xl focus:border-white/[0.08] focus:bg-white/[0.06] transition-all"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setCategoryFilter("all")}
              className={`d216-pill ${
                categoryFilter === "all" ? "d216-pill-active" : "d216-pill-inactive"
              }`}
            >
              All
            </button>
            {["interview", "roundtable", "screening", "workshop", "panel", "experience"].map(cat => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`d216-pill capitalize ${
                  categoryFilter === cat ? "d216-pill-active" : "d216-pill-inactive"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="upcoming" className="space-y-8">
          <TabsList className="bg-white/[0.04] border border-white/[0.06] rounded-full p-1.5">
            <TabsTrigger value="upcoming" className="rounded-full data-[state=active]:bg-[#3210FC] data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-[#3210FC]/20 text-white/50 px-5">
              Upcoming ({upcomingEvents.length})
            </TabsTrigger>
            {user && (
              <TabsTrigger value="my-events" className="rounded-full data-[state=active]:bg-[#3210FC] data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-[#3210FC]/20 text-white/50 px-5">
                My Events ({myEvents.length})
              </TabsTrigger>
            )}
            <TabsTrigger value="past" className="rounded-full data-[state=active]:bg-[#3210FC] data-[state=active]:text-white data-[state=active]:shadow-lg data-[state=active]:shadow-[#3210FC]/20 text-white/50 px-5">
              Past ({pastEvents.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upcoming" className="space-y-6">
            {upcomingEvents.length === 0 ? (
              <div className="text-center py-20">
                <div className="w-16 h-16 rounded-2xl bg-white/[0.04] flex items-center justify-center mx-auto mb-4">
                  <Calendar className="w-7 h-7 text-white/20" />
                </div>
                <p className="text-white/30 text-[15px]">No upcoming events {searchTerm || categoryFilter !== "all" ? 'matching your filters' : ''}</p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {upcomingEvents.map((event, i) => (
                  <EventCard key={event.id} event={event} index={i} user={user}
                    userRsvp={allRsvps.find(r => r.event_id === event.id)}
                    onRsvp={(status) => rsvpMutation.mutate({ eventId: event.id, status })}
                    onClick={() => setSelectedEvent(event)} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="my-events" className="space-y-6">
            {myEvents.length === 0 ? (
              <div className="text-center py-20">
                <div className="w-16 h-16 rounded-2xl bg-white/[0.04] flex items-center justify-center mx-auto mb-4">
                  <Users className="w-7 h-7 text-white/20" />
                </div>
                <p className="text-white/30 text-[15px]">You haven't RSVP'd to any events yet</p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {myEvents.map((event, i) => (
                  <EventCard key={event.id} event={event} index={i} user={user}
                    userRsvp={allRsvps.find(r => r.event_id === event.id)}
                    onRsvp={(status) => rsvpMutation.mutate({ eventId: event.id, status })}
                    onClick={() => setSelectedEvent(event)} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="past" className="space-y-6">
            {pastEvents.length === 0 ? (
              <div className="text-center py-20">
                <div className="w-16 h-16 rounded-2xl bg-white/[0.04] flex items-center justify-center mx-auto mb-4">
                  <Calendar className="w-7 h-7 text-white/20" />
                </div>
                <p className="text-white/30 text-[15px]">No past events</p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {pastEvents.map((event, i) => (
                  <EventCard key={event.id} event={event}
                    user={user}
                    userRsvp={allRsvps.find(r => r.event_id === event.id)}
                    onClick={() => setSelectedEvent(event)}
                    isPast
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {selectedEvent && (
        <EventDetailsModal
          event={selectedEvent}
          user={user}
          onClose={() => setSelectedEvent(null)}
          isAdmin={isAdmin}
        />
      )}

      {showCreateForm && (
        <EventFormModal onClose={() => setShowCreateForm(false)} />
      )}
    </div>
  );
}
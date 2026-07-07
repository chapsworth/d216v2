import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin, Clock, Users, ArrowLeft, Ticket, ExternalLink, Check, Crown, QrCode } from "lucide-react";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { toast } from "sonner";
import Breadcrumb from "@/components/shared/Breadcrumb";
import { EventDetailSkeleton } from "@/components/shared/Skeletons";
import EventStaffPanel from "@/components/events/EventStaffPanel";
import EventTicketQRSection from "@/components/events/EventTicketQRSection";
import { hasRole } from "@/lib/roles";

export default function EventDetail() {
  const [searchParams] = useSearchParams();
  const eventId = searchParams.get("id");
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { user } = useAuth();

  const { data: event, isLoading } = useQuery({
    queryKey: ['event-detail', eventId],
    queryFn: async () => {
      const { data, error } = await supabase.from('events').select('*').eq('id', eventId).single();
      if (error) throw error;
      return data;
    },
    enabled: !!eventId,
  });

  const { data: myRsvp } = useQuery({
    queryKey: ['my-rsvp', eventId, user?.email],
    queryFn: async () => {
      if (!user) return null;
      const { data: rsvps } = await supabase.from('rsvps').select('*').eq('event_id', eventId).eq('user_email', user.email);
      return rsvps?.[0] || null;
    },
    enabled: !!user && !!eventId,
  });

  const { data: rsvpCount } = useQuery({
    queryKey: ['rsvp-count', eventId],
    queryFn: async () => {
      const { data: rsvps } = await supabase.from('rsvps').select('*').eq('event_id', eventId).eq('status', 'going');
      return (rsvps || []).length;
    },
    enabled: !!eventId,
    initialData: 0,
  });

  const rsvpMutation = useMutation({
    mutationFn: async () => {
      if (myRsvp?.status === 'going') {
        const { data } = await supabase.from('rsvps').update({ status: 'not_going' }).eq('id', myRsvp.id).select().single();
        return data;
      }
      if (myRsvp) {
        const { data } = await supabase.from('rsvps').update({ status: 'going' }).eq('id', myRsvp.id).select().single();
        return data;
      }
      const { data } = await supabase.from('rsvps').insert({
        event_id: eventId,
        user_email: user.email,
        user_name: user.full_name || user.email,
        status: 'going',
        source: 'web',
        rsvp_date: new Date().toISOString(),
      }).select().single();
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-rsvp'] });
      queryClient.invalidateQueries({ queryKey: ['rsvp-count'] });
      toast.success(myRsvp?.status === 'going' ? 'RSVP cancelled' : "You're on the list!");
    },
  });

  if (isLoading) {
    return <EventDetailSkeleton />;
  }

  if (!event) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-4">
        <h2 className="text-xl font-bold text-white mb-2">Event not found</h2>
        <Link to={createPageUrl("Events")}>
          <Button className="bg-[#3210FC] text-white mt-4">Back to Events</Button>
        </Link>
      </div>
    );
  }

  const isPast = new Date(event.date) < new Date();
  const isGoing = myRsvp?.status === 'going';

  const EVENT_TYPE_COLORS = {
    marquee: '#eab308',
    tdh: '#22c55e',
    community: '#06b6d4',
    workshop: '#8b5cf6',
    screening: '#ec4899',
  };

  return (
    <div className="d216-page-bottom max-w-5xl mx-auto">
      {/* Breadcrumb */}
      <div className="px-4 lg:px-8 pt-4">
        <Breadcrumb items={[
          { label: 'Events', href: createPageUrl('Events') },
          { label: event?.title || 'Event' },
        ]} />
        <Button variant="ghost" onClick={() => navigate(-1)} className="text-white/50 hover:text-white -ml-2">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back
        </Button>
      </div>

      {/* Hero Image */}
      {event.image_url && (
        <div className="relative h-56 sm:h-72 md:h-80 overflow-hidden mx-4 rounded-2xl mt-2">
          <img src={event.image_url} alt={event.title} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        </div>
      )}

      {/* Content */}
      <div className="px-4 mt-6 space-y-6">
        {/* Badges */}
        <div className="flex flex-wrap gap-2">
          {event.event_type && (
            <Badge style={{ backgroundColor: `${EVENT_TYPE_COLORS[event.event_type] || '#3210FC'}20`, color: EVENT_TYPE_COLORS[event.event_type] || '#3210FC', border: 'none' }} className="text-xs font-medium">
              {event.event_type.replace('_', ' ').toUpperCase()}
            </Badge>
          )}
          {event.category && (
            <Badge variant="outline" className="text-xs text-[#727CFF] border-[#727CFF]/30">{event.category}</Badge>
          )}
          {event.is_members_only && (
            <Badge className="bg-yellow-500/20 text-yellow-400 border-0 text-xs"><Crown className="w-3 h-3 mr-1" /> Members Only</Badge>
          )}
          {event.is_featured && (
            <Badge className="bg-[#3210FC]/20 text-[#3210FC] border-0 text-xs">Featured</Badge>
          )}
          {isPast && (
            <Badge className="bg-white/10 text-white/40 border-0 text-xs">Past Event</Badge>
          )}
        </div>

        {/* Title */}
        <h1 className="text-3xl sm:text-4xl font-bold text-white leading-tight">{event.title}</h1>

        {/* Date & Location Cards */}
        <div className="grid sm:grid-cols-2 gap-4">
          <Card className="d216-glass rounded-xl p-4">
            <div className="flex gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#3210FC]/20 flex items-center justify-center">
                <Calendar className="w-5 h-5 text-[#3210FC]" />
              </div>
              <div>
                <p className="text-white font-medium text-sm">{format(new Date(event.date), "EEEE, MMMM d, yyyy")}</p>
                <p className="text-[#727CFF] text-xs mt-0.5">
                  {format(new Date(event.date), "h:mm a")}
                  {event.end_date && ` – ${format(new Date(event.end_date), "h:mm a")}`}
                </p>
              </div>
            </div>
          </Card>

          {event.location && (
            <Card className="d216-glass rounded-xl p-4">
              <div className="flex gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#3210FC]/20 flex items-center justify-center">
                  <MapPin className="w-5 h-5 text-[#3210FC]" />
                </div>
                <div className="flex-1 min-w-0">
                  {event.venue && (
                    <p className="text-white font-medium text-sm truncate">{event.venue}</p>
                  )}
                  <p className={`${event.venue ? 'text-[#727CFF] text-xs' : 'text-white font-medium text-sm'} truncate`}>{event.location}</p>
                  {(event.latitude && event.longitude) ? (
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${event.latitude},${event.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#727CFF] hover:text-white text-[11px] inline-flex items-center gap-1 mt-1"
                    >
                      <ExternalLink className="w-3 h-3" /> Directions
                    </a>
                  ) : (
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#727CFF] hover:text-white text-[11px] inline-flex items-center gap-1 mt-1"
                    >
                      <ExternalLink className="w-3 h-3" /> Directions
                    </a>
                  )}
                  {event.organizer && (
                    <p className="text-white/40 text-[11px] mt-1">Hosted by {event.organizer}</p>
                  )}
                </div>
              </div>
            </Card>
          )}
        </div>

        {/* Ticket & Capacity */}
        <div className="grid grid-cols-2 gap-4">
          <Card className="d216-glass rounded-xl p-4 text-center">
            <Ticket className="w-5 h-5 text-[#3210FC] mx-auto mb-1" />
            <p className="text-white font-bold text-lg">{event.ticket_price ? `$${event.ticket_price}` : 'Free'}</p>
            <p className="text-[#727CFF] text-xs">Ticket Price</p>
          </Card>
          <Card className="d216-glass rounded-xl p-4 text-center">
            <Users className="w-5 h-5 text-[#3210FC] mx-auto mb-1" />
            <p className="text-white font-bold text-lg">{rsvpCount}{event.capacity ? ` / ${event.capacity}` : ''}</p>
            <p className="text-[#727CFF] text-xs">Attending</p>
          </Card>
        </div>

        {/* Description */}
        {event.description && (
          <div>
            <h3 className="text-white font-semibold mb-3">About This Event</h3>
            <Card className="d216-glass rounded-xl p-5">
              <p className="text-white/80 text-sm leading-relaxed whitespace-pre-wrap">{event.description}</p>
            </Card>
          </div>
        )}

        {/* Staff console — only renders for volunteer+ users */}
        <EventStaffPanel event={event} />

        {/* Ticket QR codes — visible to everyone, one card per ticket URL.
            Tapping a card opens the full-screen swipeable slider. */}
        <EventTicketQRSection event={event} />

        {/* Integration badges */}
        {(event.eventbrite_id || event.humanitix_id) && (
          <div className="flex gap-2">
            {event.eventbrite_id && (
              <Badge variant="outline" className="text-orange-400 border-orange-400/30 text-xs">via Eventbrite</Badge>
            )}
            {event.humanitix_id && (
              <Badge variant="outline" className="text-green-400 border-green-400/30 text-xs">via Humanitix</Badge>
            )}
          </div>
        )}

        {/* Action Buttons */}
        {!isPast && (
          <div className="space-y-3 pt-2">
            {event.ticket_url && (
              <a href={event.ticket_url} target="_blank" rel="noopener noreferrer" className="block">
                <Button className="w-full bg-gradient-to-r from-[#3210FC] to-[#727CFF] text-white py-6 text-base">
                  Get Tickets <ExternalLink className="w-4 h-4 ml-2" />
                </Button>
              </a>
            )}
            {event.ticket_price && !event.ticket_url && (
              <Link to={createPageUrl(`Checkout?type=event&eventId=${event.id}&name=${encodeURIComponent(event.title)}&price=${event.ticket_price}`)}>
                <Button className="w-full bg-gradient-to-r from-[#3210FC] to-[#727CFF] text-white py-6 text-base">
                  Buy Ticket &middot; ${event.ticket_price}
                </Button>
              </Link>
            )}
            {user ? (
              <Button
                onClick={() => rsvpMutation.mutate()}
                disabled={rsvpMutation.isPending}
                className={`w-full py-6 text-base ${
                  isGoing
                    ? 'bg-green-600 hover:bg-green-700 text-white'
                    : 'bg-white/10 hover:bg-white/15 text-white border border-white/10'
                }`}
              >
                {isGoing ? (
                  <><Check className="w-4 h-4 mr-2" /> You're on the list!</>
                ) : (
                  event.ticket_url ? 'RSVP (I already have a ticket)' : "RSVP — I'm Going"
                )}
              </Button>
            ) : (
              <Link to={createPageUrl(`Login?redirectTo=${encodeURIComponent(window.location.pathname + window.location.search)}`)}>
                <Button className="w-full bg-white/10 hover:bg-white/15 text-white border border-white/10 py-6 text-base">
                  Sign in to RSVP
                </Button>
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

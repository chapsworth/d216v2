import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin, Users, Clock, QrCode, CheckCircle, X, Edit, Trash2 } from "lucide-react";
import { format } from "date-fns";
import EventFormModal from "./EventFormModal";
import { toast } from "sonner";
import { createPageUrl } from "@/utils";

export default function EventDetailsModal({ event, user, onClose, isAdmin }) {
  const queryClient = useQueryClient();
  const [showEditForm, setShowEditForm] = useState(false);
  const [showQRCode, setShowQRCode] = useState(false);
  
  const { data: rsvps } = useQuery({
    queryKey: ['rsvps', event.id],
    queryFn: async () => {
      const { data, error } = await supabase.from('rsvps').select('*').eq('event_id', event.id);
      if (error) throw error;
      return data;
    },
    initialData: [],
  });

  const { data: userCheckIn } = useQuery({
    queryKey: ['checkin', event.id, user?.email],
    queryFn: async () => {
      const { data, error } = await supabase.from('event_check_ins').select('*').eq('event_id', event.id).eq('user_email', user?.email);
      if (error) throw error;
      return data;
    },
    initialData: [],
    enabled: !!user,
  });

  const userRsvp = rsvps.find(r => r.user_email === user?.email);
  const isCheckedIn = userCheckIn.length > 0;
  const goingCount = rsvps.filter(r => r.status === 'going').length;

  const rsvpMutation = useMutation({
    mutationFn: async (status) => {
      if (userRsvp) {
        const { data, error } = await supabase.from('rsvps').update({ status }).eq('id', userRsvp.id).select().single();
        if (error) throw error;
        return data;
      } else {
        const checkInCode = `${event.id}-${user.email}-${Date.now()}`.replace(/[^a-zA-Z0-9]/g, '');
        const pin = Math.floor(10000 + Math.random() * 90000).toString();
        
        const { data: rsvp, error: rsvpError } = await supabase.from('rsvps').insert({
          event_id: event.id,
          user_email: user.email,
          user_name: user.full_name,
          status,
          check_in_code: checkInCode,
          pin: pin
        }).select().single();
        if (rsvpError) throw rsvpError;

        // Send RSVP confirmation email
        if (status === 'going') {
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

            // Create notification
            await supabase.from('notifications').insert({
              user_email: user.email,
              title: "RSVP Confirmed!",
              message: `You're registered for ${event.title}. Check your email for your check-in PIN.`,
              type: "rsvp",
              action_url: createPageUrl('Events'),
              related_id: event.id
            }).select().single();
          } catch (emailError) {
            console.error('Failed to send email:', emailError);
          }
        }

        return rsvp;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rsvps', event.id] });
      queryClient.invalidateQueries({ queryKey: ['my-rsvps'] });
      queryClient.invalidateQueries({ queryKey: ['all-rsvps'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success(userRsvp ? 'RSVP updated!' : 'RSVP confirmed! Check your email for your check-in PIN.');
    },
  });

  const checkInMutation = useMutation({
    mutationFn: async () => {
      const { data: checkIn, error: checkInError } = await supabase.from('event_check_ins').insert({
        event_id: event.id,
        user_email: user.email,
        user_name: user.full_name,
        check_in_time: new Date().toISOString(),
        check_in_method: 'mobile_app'
      }).select().single();
      if (checkInError) throw checkInError;

      // Send check-in confirmation email
      try {
        await supabase.functions.invoke('send-email', {
          body: {
            type: 'check_in_confirmation',
            data: {
              recipient_email: user.email,
              user_name: user.full_name,
              event_title: event.title,
              check_in_time: format(new Date(), "h:mm a"),
              app_url: window.location.origin + createPageUrl('Events')
            }
          }
        });

        // Create notification
        await supabase.from('notifications').insert({
          user_email: user.email,
          title: "Thanks for attending!",
          message: `You've checked in to ${event.title}. We hope you enjoy the event!`,
          type: "event",
          action_url: createPageUrl('Events'),
          related_id: event.id
        }).select().single();
      } catch (emailError) {
        console.error('Failed to send email:', emailError);
      }

      return checkIn;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['checkin', event.id, user?.email] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      toast.success('Checked in successfully!');
    },
  });

  const deleteEventMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('events').delete().eq('id', event.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      toast.success('Event deleted');
      onClose();
    },
  });

  if (showEditForm) {
    return (
      <EventFormModal 
        event={event}
        onClose={() => setShowEditForm(false)}
      />
    );
  }

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto d216-glass rounded-2xl">
        <DialogHeader>
          <div className="flex items-start justify-between">
            <DialogTitle className="text-2xl font-bold text-white pr-8">
              {event.title}
            </DialogTitle>
            {isAdmin && (
              <div className="flex gap-2">
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => setShowEditForm(true)}
                  className="text-[#727CFF] hover:text-white"
                >
                  <Edit className="w-4 h-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    if (confirm('Are you sure you want to delete this event?')) {
                      deleteEventMutation.mutate();
                    }
                  }}
                  className="text-red-400 hover:text-red-300"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>
        </DialogHeader>

        {event.image_url && (
          <div className="relative h-48 -mx-6 -mt-4 mb-4 overflow-hidden">
            <img 
              src={event.image_url} 
              alt={event.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f0a2e] to-transparent" />
          </div>
        )}

        <div className="space-y-4">
          {/* Event Info */}
          <div className="grid gap-3">
            <div className="flex items-center gap-3 text-white/80">
              <Calendar className="w-5 h-5 text-[#3210FC]" />
              <span>{format(new Date(event.date), "EEEE, MMMM d, yyyy 'at' h:mm a")}</span>
            </div>
            
            {event.location && (
              <div className="flex items-center gap-3 text-white/80">
                <MapPin className="w-5 h-5 text-[#3210FC]" />
                <span>{event.location}</span>
              </div>
            )}

            <div className="flex items-center gap-3 text-white/80">
              <Users className="w-5 h-5 text-[#3210FC]" />
              <span>{goingCount} {goingCount === 1 ? 'person' : 'people'} going</span>
            </div>

            {event.capacity && (
              <div className="flex items-center gap-3 text-white/80">
                <Clock className="w-5 h-5 text-[#3210FC]" />
                <span>Capacity: {goingCount} / {event.capacity}</span>
              </div>
            )}
          </div>

          {/* Description */}
          {event.description && (
            <div className="bg-white/[0.04] rounded-lg p-4">
              <p className="text-white/80 whitespace-pre-wrap">{event.description}</p>
            </div>
          )}

          {/* Membership Requirement Badge */}
          {event.membership_required && (
            <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">
              Members Only
            </Badge>
          )}

          {/* User Actions */}
          {user && (
            <div className="space-y-3 pt-4 border-t border-white/[0.08]">
              {/* RSVP Status */}
              <div className="flex gap-2">
                <Button
                  onClick={() => rsvpMutation.mutate('going')}
                  disabled={rsvpMutation.isPending}
                  className={`flex-1 ${
                    userRsvp?.status === 'going'
                      ? 'bg-green-600 hover:bg-green-700'
                      : 'bg-[#3210FC] hover:bg-[#3210FC]/90'
                  }`}
                >
                  <CheckCircle className="w-4 h-4 mr-2" />
                  {userRsvp?.status === 'going' ? 'Going' : 'RSVP'}
                </Button>
                
                {userRsvp?.status === 'going' && (
                  <Button
                    onClick={() => rsvpMutation.mutate('not_going')}
                    disabled={rsvpMutation.isPending}
                    variant="outline"
                    className="border-white/[0.08] text-[#727CFF]"
                  >
                    <X className="w-4 h-4 mr-2" />
                    Cancel
                  </Button>
                )}
              </div>

              {/* Check-in Button / QR Code */}
              {userRsvp?.status === 'going' && (
                <div className="space-y-3">
                  {!isCheckedIn ? (
                    <>
                      <Button
                        onClick={() => checkInMutation.mutate()}
                        disabled={checkInMutation.isPending}
                        className="w-full bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800"
                      >
                        <CheckCircle className="w-4 h-4 mr-2" />
                        Check In Now
                      </Button>
                      
                      <Button
                        onClick={() => setShowQRCode(!showQRCode)}
                        variant="outline"
                        className="w-full border-white/[0.08] text-[#727CFF]"
                      >
                        <QrCode className="w-4 h-4 mr-2" />
                        {showQRCode ? 'Hide' : 'Show'} QR Code
                      </Button>
                    </>
                  ) : (
                    <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4 text-center">
                      <CheckCircle className="w-8 h-8 text-green-400 mx-auto mb-2" />
                      <p className="text-green-400 font-medium">You're checked in!</p>
                    </div>
                  )}

                  {showQRCode && userRsvp && (
                    <div className="bg-white p-6 rounded-lg">
                      <div className="text-center space-y-3">
                        <div className="text-sm text-gray-600 font-medium">Your Check-In Code</div>
                        <div className="bg-gray-100 p-4 rounded-lg">
                          <div className="font-mono text-2xl font-bold text-gray-900">
                            {userRsvp.pin}
                          </div>
                        </div>
                        <div className="text-xs text-gray-500">
                          Show this code at the event entrance or use the QR scanner
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { hasRole } from "@/lib/roles";
import { Calendar, Star, ArrowLeft, RefreshCw, Download, CheckCircle2, Search, Edit, Trash2, ExternalLink, QrCode, ScanLine } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { motion } from "framer-motion";
import BulkEventbriteImport from "../components/staff/BulkEventbriteImport";
import HumanitixSyncCard from "../components/staff/HumanitixSyncCard";
import EventFormModal from "../components/events/EventFormModal";
import EventsSectionTabs from "../components/staff/EventsSectionTabs";

export default function StaffEventsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [syncingEventId, setSyncingEventId] = useState(null);
  const [syncingHumanitixId, setSyncingHumanitixId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [editingEvent, setEditingEvent] = useState(null);
  const [showCreateEvent, setShowCreateEvent] = useState(false);

  const { user } = useAuth();

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['events'],
    queryFn: async () => {
      const { data } = await supabase.from('events').select('*').order('date', { ascending: false }).limit(100);
      return data || [];
    },
    enabled: !!user,
  });

  const setTonightListMutation = useMutation({
    mutationFn: async (eventId) => {
      const { data: allEvents } = await supabase.from('events').select('*');
      const updates = [];
      for (const e of (allEvents || [])) {
        if (e.is_tonight_list && e.id !== eventId) {
          updates.push(supabase.from('events').update({ is_tonight_list: false }).eq('id', e.id));
        }
      }
      await Promise.all(updates);
      const { data, error } = await supabase.from('events').update({ is_tonight_list: true }).eq('id', eventId).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['tonight-event'] });
      toast.success('Tonight\'s List updated!');
    },
  });

  const deleteEventMutation = useMutation({
    mutationFn: async (eventId) => {
      const { error } = await supabase.from('events').delete().eq('id', eventId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['tonight-event'] });
      toast.success('Event deleted successfully');
    },
  });

  const syncEventbriteMutation = useMutation({
    mutationFn: async (eventId) => {
      const startedAt = Date.now();
      try {
        const { data: response, error } = await supabase.functions.invoke('sync-eventbrite', { body: { event_id: eventId } });
        if (error) throw error;
        await supabase.rpc('log_sync_run', {
          p_source: 'eventbrite', p_status: 'success', p_trigger: 'manual',
          p_duration_ms: Date.now() - startedAt,
          p_initiated_by: user?.email ?? null,
          p_details: { event_id: eventId, ...(response || {}) },
        });
        return response;
      } catch (err) {
        await supabase.rpc('log_sync_run', {
          p_source: 'eventbrite', p_status: 'failure', p_trigger: 'manual',
          p_duration_ms: Date.now() - startedAt,
          p_error: err?.message || String(err),
          p_initiated_by: user?.email ?? null,
          p_details: { event_id: eventId },
        });
        throw err;
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      toast.success(data.message || 'Eventbrite data synced!');
      setSyncingEventId(null);
    },
    onError: (error) => {
      toast.error(`Sync failed: ${error.message}`);
      setSyncingEventId(null);
    }
  });

  const syncHumanitixMutation = useMutation({
    mutationFn: async (eventId) => {
      const startedAt = Date.now();
      try {
        const { data: response, error } = await supabase.functions.invoke('sync-humanitix', { body: { event_id: eventId } });
        if (error) throw error;
        await supabase.rpc('log_sync_run', {
          p_source: 'humanitix', p_status: 'success', p_trigger: 'manual',
          p_duration_ms: Date.now() - startedAt,
          p_initiated_by: user?.email ?? null,
          p_details: { event_id: eventId, ...(response || {}) },
        });
        return response;
      } catch (err) {
        await supabase.rpc('log_sync_run', {
          p_source: 'humanitix', p_status: 'failure', p_trigger: 'manual',
          p_duration_ms: Date.now() - startedAt,
          p_error: err?.message || String(err),
          p_initiated_by: user?.email ?? null,
          p_details: { event_id: eventId },
        });
        throw err;
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      setSyncingHumanitixId(null);
      toast.success(data.message || 'Humanitix sync completed');
    },
    onError: (error) => {
      setSyncingHumanitixId(null);
      toast.error(`Humanitix sync failed: ${error.message}`);
    }
  });

  const handleSyncEventbrite = (eventId) => {
    setSyncingEventId(eventId);
    syncEventbriteMutation.mutate(eventId);
  };

  const handleSyncHumanitix = (eventId) => {
    setSyncingHumanitixId(eventId);
    syncHumanitixMutation.mutate(eventId);
  };

  const handleDeleteEvent = (eventId, eventTitle) => {
    if (window.confirm(`Delete "${eventTitle}"?`)) {
      deleteEventMutation.mutate(eventId);
    }
  };

  if (!user) return null;

  const now = new Date();
  const filteredEvents = events.filter(e => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    return e.title?.toLowerCase().includes(search) ||
           e.location?.toLowerCase().includes(search) ||
           e.description?.toLowerCase().includes(search);
  });

  const upcomingEvents = filteredEvents.filter(e => new Date(e.date) >= now);
  const pastEvents = filteredEvents.filter(e => new Date(e.date) < now);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-[#727CFF] text-lg">Loading events...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-20 p-4 md:p-6">
      <div className="max-w-7xl mx-auto">
        <EventsSectionTabs />
        <div className="mb-8">
          
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#3210FC]/15 flex items-center justify-center">
                <Calendar className="w-7 h-7 text-[#727CFF]" />
              </div>
              <div>
                <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">STAFF PORTAL</p>
                <h1 className="d216-heading text-3xl font-bold text-white mb-2">Event Management</h1>
                <p className="text-white/40 text-[15px]">Manage events and sync with Eventbrite/Humanitix</p>
              </div>
            </div>
            
            <div className="flex gap-2">
              <Button
                onClick={() => setShowCreateEvent(true)}
                className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
              >
                <Calendar className="w-4 h-4 mr-2" />
                Create Event
              </Button>
              <Button
                onClick={() => setShowBulkImport(true)}
                className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white"
              >
                <Download className="w-4 h-4 mr-2" />
                Import from Eventbrite
              </Button>
            </div>
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#727CFF]" />
            <Input
              placeholder="Search events by title, location, or description..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 bg-white/[0.05] border-white/[0.08] text-white placeholder:text-white/25"
            />
          </div>
        </div>

        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold text-white">Upcoming Events ({upcomingEvents.length})</h2>
          </div>
          
          {upcomingEvents.length === 0 ? (
            <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-8 text-center">
              <div className="w-16 h-16 rounded-2xl bg-white/[0.04] flex items-center justify-center mx-auto mb-5">
                <Calendar className="w-8 h-8 text-[#727CFF]" />
              </div>
              <p className="text-white/40 text-[15px]">No upcoming events {searchTerm && 'matching your search'}</p>
            </Card>
          ) : (
            <div className="space-y-4">
              {upcomingEvents.map((event, idx) => (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                >
                  <Card 
                    className={`p-4 md:p-6 border-2 transition-all ${
                      event.is_tonight_list 
                        ? 'bg-gradient-to-br from-[#3210FC]/40 to-purple-900/40 border-[#3210FC]' 
                        : 'bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08]'
                    }`}
                  >
                    <div className="flex flex-col md:flex-row gap-4 md:gap-6">
                      {event.image_url && (
                        <img 
                          src={event.image_url}
                          alt={event.title}
                          className="w-full md:w-32 h-48 md:h-32 object-cover rounded-lg"
                        />
                      )}
                      <div className="flex-1 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div>
                            <h3 className="text-xl font-bold text-white mb-1">{event.title}</h3>
                            <p className="text-[#727CFF]">
                              {format(new Date(event.date), "EEEE, MMMM d, yyyy 'at' h:mm a")}
                            </p>
                            {event.location && (
                              <p className="text-white/80 text-sm mt-1">{event.location}</p>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Badge className={`${
                              event.event_type === 'marquee' ? 'bg-purple-600' :
                              event.event_type === 'online' ? 'bg-blue-600' :
                              'bg-[#3210FC]'
                            } text-white capitalize`}>
                              {event.event_type}
                            </Badge>
                            {event.is_tonight_list && (
                              <Badge className="bg-yellow-600 text-white">
                                Tonight's List
                              </Badge>
                            )}
                          </div>
                        </div>

                        {(event.eventbrite_id || event.event_type === 'marquee') && (
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                            {event.eventbrite_id && (
                              <Card className="bg-gradient-to-br from-blue-900/20 to-transparent border-blue-500/50 p-3">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex-1 min-w-0">
                                    <h4 className="text-sm font-semibold text-white">Eventbrite</h4>
                                    {event.eventbrite_last_sync ? (
                                      <p className="text-blue-300 text-xs truncate">
                                        Synced: {format(new Date(event.eventbrite_last_sync), "MMM d, h:mm a")}
                                      </p>
                                    ) : (
                                      <p className="text-blue-300 text-xs">Not synced</p>
                                    )}
                                  </div>
                                  <Button
                                    onClick={() => handleSyncEventbrite(event.id)}
                                    variant="outline"
                                    size="sm"
                                    className="border-blue-500/50 text-blue-400 shrink-0"
                                    disabled={syncingEventId === event.id}
                                  >
                                    <RefreshCw className={`w-4 h-4 ${syncingEventId === event.id ? 'animate-spin' : ''}`} />
                                  </Button>
                                </div>
                              </Card>
                            )}

                            {event.event_type === 'marquee' && (
                              <HumanitixSyncCard
                                event={event}
                                onSync={() => handleSyncHumanitix(event.id)}
                                isSyncing={syncingHumanitixId === event.id}
                                isConfigured={true}
                              />
                            )}
                          </div>
                        )}

                        {(event.eventbrite_url || event.humanitix_url) && (
                          <div className="flex flex-wrap gap-2">
                            {event.eventbrite_url && (
                              <a href={event.eventbrite_url} target="_blank" rel="noopener noreferrer">
                                <Button variant="outline" size="sm" className="border-white/[0.08] text-[#727CFF]">
                                  <ExternalLink className="w-3 h-3 mr-1" />
                                  Eventbrite
                                </Button>
                              </a>
                            )}
                            {event.humanitix_url && (
                              <a href={event.humanitix_url} target="_blank" rel="noopener noreferrer">
                                <Button variant="outline" size="sm" className="border-white/[0.08] text-[#727CFF]">
                                  <ExternalLink className="w-3 h-3 mr-1" />
                                  Humanitix
                                </Button>
                              </a>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap gap-2">
                          <Button
                            onClick={() => setTonightListMutation.mutate(event.id)}
                            disabled={event.is_tonight_list || setTonightListMutation.isPending}
                            size="sm"
                            className={`${
                              event.is_tonight_list 
                                ? 'bg-green-600 hover:bg-green-700' 
                                : 'bg-[#3210FC] hover:bg-[#3210FC]/90'
                            } text-white`}
                          >
                            {event.is_tonight_list ? (
                              <>
                                <CheckCircle2 className="w-4 h-4 mr-1" />
                                Active
                              </>
                            ) : (
                              <>
                                <Star className="w-4 h-4 mr-1" />
                                Set Tonight
                              </>
                            )}
                          </Button>

                          <Button
                            onClick={() => navigate(createPageUrl(`EventQRCodes?id=${event.id}`))}
                            variant="outline"
                            size="sm"
                            className="border-purple-500/40 text-purple-300 hover:bg-purple-500/10"
                          >
                            <QrCode className="w-4 h-4 mr-1" />
                            QR Codes
                          </Button>

                          <Button
                            onClick={() => navigate(createPageUrl(`EventScanner?eventId=${event.id}`))}
                            variant="outline"
                            size="sm"
                            className="border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                          >
                            <ScanLine className="w-4 h-4 mr-1" />
                            Scan Tickets
                          </Button>

                          <Button
                            onClick={() => setEditingEvent(event)}
                            variant="outline"
                            size="sm"
                            className="border-white/[0.08] text-[#727CFF]"
                          >
                            <Edit className="w-4 h-4 mr-1" />
                            Edit
                          </Button>

                          <Button
                            onClick={() => handleDeleteEvent(event.id, event.title)}
                            variant="outline"
                            size="sm"
                            className="border-red-500/50 text-red-400"
                          >
                            <Trash2 className="w-4 h-4 mr-1" />
                            Delete
                          </Button>
                        </div>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {pastEvents.length > 0 && (
          <div>
            <h2 className="text-2xl font-bold text-white mb-4">Past Events ({pastEvents.length})</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {pastEvents.slice(0, 9).map((event) => (
                <Card 
                  key={event.id}
                  className="bg-gradient-to-br from-gray-800/20 to-transparent border-gray-700/50 p-4 opacity-70 hover:opacity-100 transition-opacity"
                >
                  <h3 className="text-lg font-bold text-white mb-2 line-clamp-2">{event.title}</h3>
                  <p className="text-[#727CFF] text-sm">
                    {format(new Date(event.date), "MMM d, yyyy")}
                  </p>
                  {event.location && (
                    <p className="text-[#727CFF] text-xs mt-1">{event.location}</p>
                  )}
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>

      <BulkEventbriteImport
        isOpen={showBulkImport}
        onClose={() => setShowBulkImport(false)}
      />

      {showCreateEvent && (
        <EventFormModal
          onClose={() => setShowCreateEvent(false)}
        />
      )}

      {editingEvent && (
        <EventFormModal
          event={editingEvent}
          onClose={() => setEditingEvent(null)}
        />
      )}
    </div>
  );
}

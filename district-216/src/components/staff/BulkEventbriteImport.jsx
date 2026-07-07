import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/api/supabaseClient";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Calendar, MapPin, Users, Download, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { motion } from "framer-motion";

export default function BulkEventbriteImport({ isOpen, onClose }) {
  const [loading, setLoading] = useState(false);
  const [eventbriteEvents, setEventbriteEvents] = useState([]);
  const [selectedEvents, setSelectedEvents] = useState(new Set());
  const [importing, setImporting] = useState(false);
  const queryClient = useQueryClient();

  const fetchEventbriteMutation = useMutation({
    mutationFn: async () => {
      const response = await supabase.functions.invoke('fetchEventbriteEvents');
      return response.data;
    },
    onSuccess: (data) => {
      if (data.events) {
        setEventbriteEvents(data.events);
        toast.success(`Found ${data.events.length} events from Eventbrite`);
      } else {
        toast.error('No events found');
      }
      setLoading(false);
    },
    onError: (error) => {
      toast.error(`Failed to fetch events: ${error.message}`);
      setLoading(false);
    }
  });

  const handleFetchEvents = () => {
    setLoading(true);
    fetchEventbriteMutation.mutate();
  };

  const toggleEventSelection = (eventId) => {
    const newSelected = new Set(selectedEvents);
    if (newSelected.has(eventId)) {
      newSelected.delete(eventId);
    } else {
      newSelected.add(eventId);
    }
    setSelectedEvents(newSelected);
  };

  const handleImportSelected = async () => {
    if (selectedEvents.size === 0) {
      toast.error('Please select at least one event to import');
      return;
    }

    setImporting(true);
    let imported = 0;
    let errors = 0;

    for (const eventId of selectedEvents) {
      try {
        const ebEvent = eventbriteEvents.find(e => e.id === eventId);
        if (!ebEvent) continue;

        const { data: existingEvents, error: filterError } = await supabase.from('events').select('*').eq('eventbrite_id', ebEvent.id);
        if (filterError) throw filterError;

        if (existingEvents.length > 0) {
          // Update existing event
          const { error: updateError } = await supabase.from('events').update({
            title: ebEvent.name?.text || ebEvent.title,
            description: ebEvent.description?.text || ebEvent.description || '',
            date: ebEvent.start?.local || ebEvent.date,
            location: ebEvent.venue?.name || ebEvent.location || 'TBA',
            eventbrite_id: ebEvent.id,
            eventbrite_url: ebEvent.url,
            eventbrite_last_sync: new Date().toISOString(),
            image_url: ebEvent.logo?.url || ebEvent.image_url || null
          }).eq('id', existingEvents[0].id).select().single();
          if (updateError) throw updateError;
        } else {
          // Create new event
          const { error: createError } = await supabase.from('events').insert({
            title: ebEvent.name?.text || ebEvent.title,
            description: ebEvent.description?.text || ebEvent.description || '',
            event_type: 'district_house',
            category: 'interview',
            date: ebEvent.start?.local || ebEvent.date,
            location: ebEvent.venue?.name || ebEvent.location || 'The District House',
            eventbrite_id: ebEvent.id,
            eventbrite_url: ebEvent.url,
            eventbrite_last_sync: new Date().toISOString(),
            image_url: ebEvent.logo?.url || ebEvent.image_url || null,
            max_attendees: ebEvent.capacity || null
          }).select().single();
          if (createError) throw createError;
        }
        imported++;
      } catch (error) {
        console.error(`Error importing event ${eventId}:`, error);
        errors++;
      }
    }

    setImporting(false);
    queryClient.invalidateQueries({ queryKey: ['all-staff-events'] });
    queryClient.invalidateQueries({ queryKey: ['staff-events'] });
    
    if (imported > 0) {
      toast.success(`Successfully imported ${imported} event${imported > 1 ? 's' : ''}`);
    }
    if (errors > 0) {
      toast.error(`Failed to import ${errors} event${errors > 1 ? 's' : ''}`);
    }

    setSelectedEvents(new Set());
    setEventbriteEvents([]);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-white text-2xl flex items-center gap-3">
            <Download className="w-6 h-6 text-[#3210FC]" />
            Import Events from Eventbrite
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {eventbriteEvents.length === 0 ? (
            <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-8 text-center">
              <Download className="w-16 h-16 text-[#727CFF] mx-auto mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">
                Fetch Your Eventbrite Events
              </h3>
              <p className="text-[#727CFF] mb-6">
                Click below to load all your upcoming events from Eventbrite. You can then select which ones to import into your D216 system.
              </p>
              <Button
                onClick={handleFetchEvents}
                disabled={loading}
                className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Fetching Events...
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 mr-2" />
                    Fetch Events from Eventbrite
                  </>
                )}
              </Button>
            </Card>
          ) : (
            <>
              <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-white font-medium">
                      {selectedEvents.size} of {eventbriteEvents.length} events selected
                    </p>
                    <p className="text-[#727CFF] text-sm">
                      Select events to import into your system
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedEvents(new Set(eventbriteEvents.map(e => e.id)))}
                      className="border-white/[0.08] text-[#727CFF]"
                    >
                      Select All
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedEvents(new Set())}
                      className="border-white/[0.08] text-[#727CFF]"
                    >
                      Clear
                    </Button>
                  </div>
                </div>
              </Card>

              <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
                {eventbriteEvents.map((event, index) => (
                  <motion.div
                    key={event.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <Card 
                      className={`
                        p-4 cursor-pointer transition-all
                        ${selectedEvents.has(event.id)
                          ? 'bg-gradient-to-br from-[#3210FC]/40 to-purple-900/40 border-[#3210FC]'
                          : 'bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] hover:border-[#3210FC]'
                        }
                      `}
                      onClick={() => toggleEventSelection(event.id)}
                    >
                      <div className="flex gap-4">
                        <Checkbox
                          checked={selectedEvents.has(event.id)}
                          onCheckedChange={() => toggleEventSelection(event.id)}
                          className="mt-1"
                        />
                        
                        <div className="flex-1">
                          <div className="flex items-start justify-between mb-2">
                            <h3 className="text-lg font-bold text-white">
                              {event.name?.text || event.title}
                            </h3>
                            <Badge className="bg-[#3210FC] text-white ml-2">
                              {event.status}
                            </Badge>
                          </div>

                          <div className="space-y-1 text-sm">
                            {event.start?.local && (
                              <div className="flex items-center gap-2 text-[#727CFF]">
                                <Calendar className="w-4 h-4" />
                                {format(new Date(event.start.local), "EEEE, MMMM d, yyyy 'at' h:mm a")}
                              </div>
                            )}
                            
                            {event.venue?.name && (
                              <div className="flex items-center gap-2 text-[#727CFF]">
                                <MapPin className="w-4 h-4" />
                                {event.venue.name}
                              </div>
                            )}

                            {event.capacity && (
                              <div className="flex items-center gap-2 text-[#727CFF]">
                                <Users className="w-4 h-4" />
                                Capacity: {event.capacity}
                              </div>
                            )}
                          </div>

                          {event.description?.text && (
                            <p className="text-white/80 text-sm mt-2 line-clamp-2">
                              {event.description.text}
                            </p>
                          )}
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                ))}
              </div>

              <div className="flex gap-3 pt-4 border-t border-white/[0.08]">
                <Button
                  variant="outline"
                  onClick={() => {
                    setEventbriteEvents([]);
                    setSelectedEvents(new Set());
                  }}
                  className="flex-1 border-white/[0.08] text-[#727CFF]"
                >
                  Back
                </Button>
                <Button
                  onClick={handleImportSelected}
                  disabled={selectedEvents.size === 0 || importing}
                  className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
                >
                  {importing ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Importing...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4 mr-2" />
                      Import {selectedEvents.size} Event{selectedEvents.size !== 1 ? 's' : ''}
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
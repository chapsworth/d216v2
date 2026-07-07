import React, { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronLeft, ChevronRight, Clock, MapPin, Users, Edit, Trash2, Star, Plus, X, Paperclip } from "lucide-react";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isSameMonth, addMonths, subMonths, startOfWeek, endOfWeek } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/api/supabaseClient";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import ImageUpload from "../shared/ImageUpload";

export default function InteractiveCalendar({ events, onEventClick, onEditEvent, onDeleteEvent }) {
  const queryClient = useQueryClient();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(null);
  const [showQuickCreate, setShowQuickCreate] = useState(false);
  const [quickCreateDate, setQuickCreateDate] = useState(null);
  const [quickEventData, setQuickEventData] = useState({
    title: "",
    event_type: "district_house",
    time: "18:00",
    image_url: ""
  });

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(monthEnd);
  const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const getEventsForDay = (day) => {
    return events.filter(event => {
      const eventDate = new Date(event.date);
      return isSameDay(eventDate, day);
    });
  };

  const handlePrevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
  const handleNextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const handleToday = () => setCurrentMonth(new Date());

  const selectedDayEvents = selectedDate ? getEventsForDay(selectedDate) : [];

  const eventTypeColors = {
    district_house: "bg-blue-500",
    marquee: "bg-purple-500",
    online: "bg-green-500"
  };

  const createEventMutation = useMutation({
    mutationFn: async (eventData) => {
      const { data, error } = await supabase.from('events').insert(eventData).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-staff-events'] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
      toast.success('Event created!');
      setShowQuickCreate(false);
      setQuickEventData({ title: "", event_type: "district_house", time: "18:00", image_url: "" });
    },
    onError: (error) => {
      toast.error(`Failed to create event: ${error.message}`);
    }
  });

  const handleQuickCreate = (day, e) => {
    e.stopPropagation();
    setQuickCreateDate(day);
    setShowQuickCreate(true);
  };

  const handleQuickEventSubmit = () => {
    if (!quickEventData.title.trim()) {
      toast.error('Please enter an event title');
      return;
    }

    const [hours, minutes] = quickEventData.time.split(':').map(Number);
    const eventDate = new Date(quickCreateDate);
    eventDate.setHours(hours, minutes, 0, 0);

    createEventMutation.mutate({
      title: quickEventData.title,
      event_type: quickEventData.event_type,
      date: eventDate.toISOString(),
      image_url: quickEventData.image_url || null
    });
  };

  return (
    <div className="space-y-4 relative z-10">
      <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-3 md:p-6 relative z-10">
        {/* Calendar Header */}
        <div className="flex items-center justify-between mb-4 md:mb-6">
          <div className="flex items-center gap-2 md:gap-4">
            <Button
              onClick={handlePrevMonth}
              variant="ghost"
              size="sm"
              className="text-[#727CFF] hover:bg-white/[0.04] p-1 md:p-2"
            >
              <ChevronLeft className="w-5 h-5" />
            </Button>
            <h2 className="text-lg md:text-2xl font-bold text-white text-center min-w-[140px] md:min-w-[180px]">
              {format(currentMonth, "MMM yyyy")}
            </h2>
            <Button
              onClick={handleNextMonth}
              variant="ghost"
              size="sm"
              className="text-[#727CFF] hover:bg-white/[0.04] p-1 md:p-2"
            >
              <ChevronRight className="w-5 h-5" />
            </Button>
          </div>
          <Button
            onClick={handleToday}
            variant="outline"
            size="sm"
            className="border-white/[0.08] text-[#727CFF] hover:bg-white/[0.04] text-xs md:text-sm px-2 md:px-3"
          >
            Today
          </Button>
        </div>
        <p className="text-xs md:text-sm text-[#727CFF] mb-3 md:mb-4 text-center md:text-left">Tap a date to view events</p>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-1 md:gap-2">
          {/* Day Headers */}
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, idx) => (
            <div key={idx} className="text-center text-xs md:text-sm font-medium text-[#727CFF] py-1 md:py-2">
              <span className="md:hidden">{day}</span>
              <span className="hidden md:inline">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][idx]}</span>
            </div>
          ))}

          {/* Calendar Days */}
          {calendarDays.map((day, idx) => {
            const dayEvents = getEventsForDay(day);
            const isCurrentMonth = isSameMonth(day, currentMonth);
            const isToday = isSameDay(day, new Date());
            const isSelected = selectedDate && isSameDay(day, selectedDate);

            return (
              <motion.div
                key={idx}
                whileTap={{ scale: 0.95 }}
                className={`
                  relative aspect-square md:aspect-auto md:min-h-[80px] p-1 md:p-2 rounded-lg border transition-all cursor-pointer flex flex-col
                  ${isCurrentMonth ? 'text-white' : 'text-[#727CFF]/40'}
                  ${isToday ? 'border-yellow-500 bg-yellow-500/10 border-2' : 'border-white/[0.08]'}
                  ${isSelected ? 'border-[#3210FC] bg-white/[0.05] border-2' : ''}
                  ${!isToday && !isSelected ? 'active:bg-white/[0.05]' : ''}
                `}
                onClick={() => setSelectedDate(day)}
              >
                <div className="flex items-center justify-center md:justify-between md:items-start flex-1 md:flex-none">
                  <span className={`text-sm md:text-base font-semibold ${isToday ? 'bg-yellow-500 text-black w-7 h-7 md:w-auto md:h-auto md:bg-transparent md:text-white rounded-full flex items-center justify-center' : ''}`}>
                    {format(day, 'd')}
                  </span>
                  <button
                    onClick={(e) => handleQuickCreate(day, e)}
                    className="hidden md:flex w-5 h-5 rounded-full bg-[#3210FC]/30 hover:bg-[#3210FC] items-center justify-center transition-all opacity-60 hover:opacity-100"
                  >
                    <Plus className="w-3 h-3 text-white" />
                  </button>
                </div>
                {/* Mobile: dot indicators */}
                {dayEvents.length > 0 && (
                  <div className="flex justify-center gap-0.5 mt-auto md:mt-1">
                    <div className="md:hidden flex gap-0.5">
                      {dayEvents.slice(0, 3).map((event, i) => (
                        <div
                          key={i}
                          className={`w-1.5 h-1.5 rounded-full ${eventTypeColors[event.event_type] || 'bg-gray-500'}`}
                        />
                      ))}
                    </div>
                    {/* Desktop: bar indicators */}
                    <div className="hidden md:block space-y-1 w-full">
                      {dayEvents.slice(0, 2).map((event) => (
                        <div
                          key={event.id}
                          className={`w-full h-1.5 rounded ${eventTypeColors[event.event_type] || 'bg-gray-500'}`}
                          title={event.title}
                        />
                      ))}
                      {dayEvents.length > 2 && (
                        <p className="text-xs text-[#727CFF]">+{dayEvents.length - 2}</p>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap justify-center md:justify-start gap-3 md:gap-4 mt-4 md:mt-6 pt-3 md:pt-4 border-t border-white/[0.08]">
          <div className="flex items-center gap-1.5 md:gap-2">
            <div className="w-2 h-2 md:w-3 md:h-3 rounded-full md:rounded bg-blue-500" />
            <span className="text-[10px] md:text-xs text-[#727CFF]">District House</span>
          </div>
          <div className="flex items-center gap-1.5 md:gap-2">
            <div className="w-2 h-2 md:w-3 md:h-3 rounded-full md:rounded bg-purple-500" />
            <span className="text-[10px] md:text-xs text-[#727CFF]">Marquee</span>
          </div>
          <div className="flex items-center gap-1.5 md:gap-2">
            <div className="w-2 h-2 md:w-3 md:h-3 rounded-full md:rounded bg-green-500" />
            <span className="text-[10px] md:text-xs text-[#727CFF]">Online</span>
          </div>
        </div>


      </Card>

      {/* Quick Create Dialog */}
      <Dialog open={showQuickCreate} onOpenChange={setShowQuickCreate}>
        <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-md">
          <DialogHeader>
            <DialogTitle className="text-white text-xl flex items-center gap-2">
              <Plus className="w-5 h-5 text-[#3210FC]" />
              Quick Create Event
            </DialogTitle>
          </DialogHeader>

          {quickCreateDate && (
            <div className="space-y-4">
              <div className="text-center text-[#727CFF] text-sm">
                {format(quickCreateDate, "EEEE, MMMM d, yyyy")}
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Event Title *</label>
                <Input
                  value={quickEventData.title}
                  onChange={(e) => setQuickEventData({ ...quickEventData, title: e.target.value })}
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  placeholder="Enter event title..."
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Event Type</label>
                <Select 
                  value={quickEventData.event_type} 
                  onValueChange={(val) => setQuickEventData({ ...quickEventData, event_type: val })}
                >
                  <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="district_house">The District House</SelectItem>
                    <SelectItem value="marquee">Marquee Event</SelectItem>
                    <SelectItem value="online">Online Event</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2 flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Time
                </label>
                
                {/* Quick Presets */}
                <div className="grid grid-cols-4 gap-2 mb-3">
                  {[
                    { label: "10 AM", value: "10:00" },
                    { label: "12 PM", value: "12:00" },
                    { label: "2 PM", value: "14:00" },
                    { label: "4 PM", value: "16:00" },
                    { label: "5 PM", value: "17:00" },
                    { label: "6 PM", value: "18:00" },
                    { label: "7 PM", value: "19:00" },
                    { label: "8 PM", value: "20:00" },
                  ].map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setQuickEventData({ ...quickEventData, time: preset.value })}
                      className={`px-2 py-2 rounded-lg text-xs font-medium transition-all ${
                        quickEventData.time === preset.value
                          ? "bg-[#3210FC] text-white"
                          : "bg-white/[0.05] text-[#727CFF] hover:bg-[#3210FC]/40"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Custom Time Input */}
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#727CFF]">Or custom:</span>
                  <div className="flex items-center gap-1 bg-white/[0.05] rounded-lg p-1">
                    <select
                      value={quickEventData.time.split(':')[0]}
                      onChange={(e) => {
                        const mins = quickEventData.time.split(':')[1];
                        setQuickEventData({ ...quickEventData, time: `${e.target.value}:${mins}` });
                      }}
                      className="bg-transparent text-white text-center appearance-none px-2 py-1 focus:outline-none cursor-pointer"
                    >
                      {Array.from({ length: 24 }, (_, i) => i).map((h) => (
                        <option key={h} value={h.toString().padStart(2, '0')} className="bg-[#0f0a2e]">
                          {h === 0 ? '12' : h > 12 ? h - 12 : h}
                        </option>
                      ))}
                    </select>
                    <span className="text-white font-bold">:</span>
                    <select
                      value={quickEventData.time.split(':')[1]}
                      onChange={(e) => {
                        const hrs = quickEventData.time.split(':')[0];
                        setQuickEventData({ ...quickEventData, time: `${hrs}:${e.target.value}` });
                      }}
                      className="bg-transparent text-white text-center appearance-none px-2 py-1 focus:outline-none cursor-pointer"
                    >
                      {['00', '15', '30', '45'].map((m) => (
                        <option key={m} value={m} className="bg-[#0f0a2e]">{m}</option>
                      ))}
                    </select>
                    <span className="text-[#727CFF] text-sm px-2">
                      {parseInt(quickEventData.time.split(':')[0]) >= 12 ? 'PM' : 'AM'}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2 flex items-center gap-2">
                  <Paperclip className="w-4 h-4" />
                  Event Image (Optional)
                </label>
                <ImageUpload
                  value={quickEventData.image_url}
                  onChange={(url) => setQuickEventData({ ...quickEventData, image_url: url })}
                />
              </div>

              <div className="flex gap-3 pt-2">
                <Button
                  variant="outline"
                  onClick={() => setShowQuickCreate(false)}
                  className="flex-1 border-white/[0.08] text-[#727CFF]"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleQuickEventSubmit}
                  disabled={createEventMutation.isPending}
                  className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
                >
                  {createEventMutation.isPending ? 'Creating...' : 'Create Event'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Selected Date Events */}
      <AnimatePresence>
        {selectedDate && selectedDayEvents.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-white">
                  Events on {format(selectedDate, "MMMM d, yyyy")}
                </h3>
                <Button
                  onClick={() => setSelectedDate(null)}
                  variant="ghost"
                  size="sm"
                  className="text-[#727CFF]"
                >
                  Close
                </Button>
              </div>

              <div className="space-y-3">
                {selectedDayEvents.map((event) => (
                  <Card
                    key={event.id}
                    className="bg-gradient-to-br from-[#3210FC]/30 to-transparent border-white/[0.08] p-4 hover:border-[#3210FC] transition-all cursor-pointer"
                    onClick={() => onEventClick(event)}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <h4 className="text-lg font-bold text-white">{event.title}</h4>
                          {event.is_tonight_list && (
                            <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                          )}
                        </div>
                        
                        <div className="space-y-1 text-sm">
                          <div className="flex items-center gap-2 text-[#727CFF]">
                            <Clock className="w-4 h-4" />
                            {format(new Date(event.date), "h:mm a")}
                          </div>
                          
                          {event.location && (
                            <div className="flex items-center gap-2 text-[#727CFF]">
                              <MapPin className="w-4 h-4" />
                              {event.location}
                            </div>
                          )}

                          {event.max_attendees && (
                            <div className="flex items-center gap-2 text-[#727CFF]">
                              <Users className="w-4 h-4" />
                              Max {event.max_attendees} attendees
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2 mt-3">
                          <Badge className={`${eventTypeColors[event.event_type]} text-white capitalize`}>
                            {event.event_type?.replace('_', ' ')}
                          </Badge>
                          {event.category && (
                            <Badge variant="outline" className="border-white/[0.08] text-[#727CFF] capitalize">
                              {event.category}
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <Button
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditEvent(event);
                          }}
                          size="sm"
                          variant="outline"
                          className="border-white/[0.08] text-[#727CFF] hover:bg-white/[0.04]"
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm('Delete this event?')) {
                              onDeleteEvent(event.id);
                            }
                          }}
                          size="sm"
                          variant="outline"
                          className="border-red-500/50 text-red-400 hover:bg-red-900/30"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>

                    {event.description && (
                      <p className="text-sm text-white/80 mt-3 line-clamp-2">
                        {event.description}
                      </p>
                    )}
                  </Card>
                ))}
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
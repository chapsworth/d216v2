import React, { useState, useEffect } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Calendar, MapPin, CalendarPlus, Info, ArrowLeft, Clock } from "lucide-react";
import { format } from "date-fns";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

const GCAL_STORAGE_KEY = "d216_gcal_settings";

const DEFAULT_SETTINGS = {
  syncRSVPs: true,
  syncStaffEvents: true,
  addReminders: true,
};

function buildGCalUrl(event) {
  const startDate = new Date(event.date);
  const endDate = new Date(startDate.getTime() + 3 * 60 * 60 * 1000);

  const formatGCalDate = (d) =>
    d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${formatGCalDate(startDate)}/${formatGCalDate(endDate)}`,
    details: event.description || `District 216 Event: ${event.title}`,
    location: event.location || "",
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export default function GoogleCalendar() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(GCAL_STORAGE_KEY);
      if (stored) setSettings(JSON.parse(stored));
    } catch {}
  }, []);

  const saveSettings = (newSettings) => {
    setSettings(newSettings);
    localStorage.setItem(GCAL_STORAGE_KEY, JSON.stringify(newSettings));
  };

  const { user } = useAuth();

  const { data: upcomingEvents = [] } = useQuery({
    queryKey: ["upcoming-events-gcal"],
    queryFn: async () => {
      const { data: events } = await supabase.from('events').select('*').order('date', { ascending: false }).limit(10);
      const now = new Date();
      return events.filter((e) => new Date(e.date) >= now).slice(0, 8);
    },
    enabled: !!user,
  });

  const { data: myRSVPs = [] } = useQuery({
    queryKey: ["my-rsvps-gcal"],
    queryFn: async () => {
      const { data } = await supabase.from('rsvps').select('*').eq('user_email', user?.email);
      return data || [];
    },
    enabled: !!user && settings.syncRSVPs,
  });

  const addToCalendar = (event) => {
    window.open(buildGCalUrl(event), "_blank", "noopener,noreferrer");
  };

  const addAllToCalendar = () => {
    if (upcomingEvents.length === 0) return;
    addToCalendar(upcomingEvents[0]);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="flex items-center gap-3 mb-2">
        <Link to={createPageUrl("Events")}>
          <Button variant="ghost" size="icon" className="text-white/60 hover:text-white hover:bg-white/10 rounded-xl">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <h1 className="d216-heading text-3xl font-bold text-white">Google Calendar</h1>
      </div>
      <p className="text-white/50 text-sm mb-8 ml-12">
        Add D216 events to your Google Calendar. Keep track of upcoming events, your RSVPs, and staff shifts.
      </p>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 mb-8">
        <Card className="d216-glass border-white/[0.06] p-5">
          <p className="text-white/40 text-xs uppercase tracking-wider mb-1">Upcoming</p>
          <p className="text-3xl font-bold text-[#727CFF] d216-heading">{upcomingEvents.length}</p>
          <p className="text-white/30 text-xs mt-1">events</p>
        </Card>
        <Card className="d216-glass border-white/[0.06] p-5">
          <p className="text-white/40 text-xs uppercase tracking-wider mb-1">My RSVPs</p>
          <p className="text-3xl font-bold text-emerald-400 d216-heading">{myRSVPs.length}</p>
          <p className="text-white/30 text-xs mt-1">confirmed</p>
        </Card>
      </div>

      {/* Settings */}
      <Card className="d216-glass border-white/[0.06] p-6 mb-8">
        <h2 className="text-white text-lg font-semibold d216-heading mb-5">Sync Settings</h2>

        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white font-medium text-sm">Sync RSVP'd Events</p>
              <p className="text-white/30 text-xs">Add events you've RSVP'd to</p>
            </div>
            <Switch
              checked={settings.syncRSVPs}
              onCheckedChange={(v) => saveSettings({ ...settings, syncRSVPs: v })}
            />
          </div>

          <div className="d216-divider" />

          <div className="flex items-center justify-between">
            <div>
              <p className="text-white font-medium text-sm">Staff/Volunteer Events</p>
              <p className="text-white/30 text-xs">Include events you're staffing</p>
            </div>
            <Switch
              checked={settings.syncStaffEvents}
              onCheckedChange={(v) => saveSettings({ ...settings, syncStaffEvents: v })}
            />
          </div>

          <div className="d216-divider" />

          <div className="flex items-center justify-between">
            <div>
              <p className="text-white font-medium text-sm">Add Reminders</p>
              <p className="text-white/30 text-xs">1 hour before event</p>
            </div>
            <Switch
              checked={settings.addReminders}
              onCheckedChange={(v) => saveSettings({ ...settings, addReminders: v })}
            />
          </div>
        </div>
      </Card>

      {/* Add All Button */}
      {upcomingEvents.length > 0 && (
        <Button
          onClick={addAllToCalendar}
          className="w-full d216-btn-primary text-white border-0 py-5 rounded-xl font-semibold tracking-wide mb-8"
        >
          <CalendarPlus className="w-4 h-4 mr-2" />
          Add All {upcomingEvents.length} Upcoming Events
        </Button>
      )}

      {/* Event List */}
      <h2 className="text-white text-lg font-semibold d216-heading mb-4">Upcoming Events</h2>

      {upcomingEvents.length === 0 ? (
        <Card className="d216-glass border-white/[0.06] p-10 text-center">
          <p className="text-white/40">No upcoming events</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {upcomingEvents.map((event) => {
            const isRSVPd = myRSVPs.some((r) => r.event_id === event.id);
            return (
              <Card key={event.id} className="d216-glass border-white/[0.06] p-5 d216-card-hover">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-white font-semibold text-base truncate">{event.title}</h3>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <Calendar className="w-3 h-3 text-white/30 shrink-0" />
                      <span className="text-white/40 text-xs">
                        {format(new Date(event.date), "EEE, MMM d · h:mm a")}
                      </span>
                    </div>
                    {event.location && (
                      <div className="flex items-center gap-1.5 mt-1">
                        <MapPin className="w-3 h-3 text-white/20 shrink-0" />
                        <span className="text-white/30 text-xs truncate">{event.location}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 mt-2.5">
                      <Badge variant="outline" className={`text-[10px] border-white/10 ${
                        event.event_type === "marquee" ? "text-purple-400" : "text-[#727CFF]"
                      }`}>
                        {event.event_type}
                      </Badge>
                      {isRSVPd && (
                        <Badge variant="outline" className="text-[10px] text-emerald-400 border-emerald-400/20">
                          RSVP'd
                        </Badge>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => addToCalendar(event)}
                    className="border-[#727CFF]/30 text-[#727CFF] hover:bg-[#727CFF]/10 rounded-xl shrink-0"
                  >
                    <CalendarPlus className="w-3.5 h-3.5 mr-1.5" />
                    + Cal
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* How it works */}
      <Card className="d216-glass border-white/[0.06] p-6 mt-8">
        <div className="flex items-center gap-2 mb-3">
          <Info className="w-4 h-4 text-[#727CFF]" />
          <h3 className="text-white font-semibold text-sm">How it works</h3>
        </div>
        <p className="text-white/40 text-sm leading-relaxed">
          Click "+ Cal" to add individual events to your Google Calendar via the web.
          Each event will open Google Calendar with the event details pre-filled.
          Simply click "Save" in Google Calendar to confirm.
          Reminders are set at 1 hour before each event by default.
        </p>
      </Card>
    </div>
  );
}

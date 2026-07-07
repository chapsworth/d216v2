
import React, { useState, useEffect } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { 
  QrCode, Users, Download, Search, UserPlus, Clock, 
  CheckCircle, TrendingUp, Calendar, MapPin, Shield, Star
} from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { hasRole } from "@/lib/roles";

export default function EventCheckInAdmin() {
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showQRDialog, setShowQRDialog] = useState(false);
  const [showManualCheckIn, setShowManualCheckIn] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { user } = useAuth();

  const { data: events } = useQuery({
    queryKey: ['events'],
    queryFn: async () => {
      const { data } = await supabase.from('events').select('*').order('date', { ascending: false });
      return data || [];
    },
    initialData: [],
  });

  const { data: checkIns } = useQuery({
    queryKey: ['check-ins', selectedEvent?.id],
    queryFn: async () => {
      if (!selectedEvent) return [];
      const { data } = await supabase.from('event_check_ins').select('*').eq('event_id', selectedEvent.id).is('checked_out_at', null);
      return data || [];
    },
    initialData: [],
    enabled: !!selectedEvent,
  });

  // Real-time subscription for check-ins instead of polling
  useEffect(() => {
    if (!selectedEvent) return;
    const channel = supabase
      .channel(`check-ins-${selectedEvent.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'event_check_ins',
        filter: `event_id=eq.${selectedEvent.id}`,
      }, () => {
        queryClient.invalidateQueries({ queryKey: ['check-ins', selectedEvent.id] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [selectedEvent?.id, queryClient]);

  const { data: rsvps } = useQuery({
    queryKey: ['rsvps', selectedEvent?.id],
    queryFn: async () => {
      if (!selectedEvent) return [];
      const { data } = await supabase.from('rsvps').select('*').eq('event_id', selectedEvent.id).eq('status', 'going');
      return data || [];
    },
    initialData: [],
    enabled: !!selectedEvent,
  });

  const manualCheckInMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('event_check_ins').insert(data).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['check-ins'] });
      setShowManualCheckIn(false);
      toast.success('Check-in recorded!');

      // Send check-in confirmation email (non-blocking)
      if (variables.user_email) {
        supabase.functions.invoke('send-email', {
          body: {
            type: 'check_in_confirmation',
            data: {
              recipient_email: variables.user_email,
              user_name: variables.user_name || variables.user_email,
              event_title: selectedEvent?.title,
              check_in_time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
              app_url: window.location.origin
            }
          }
        }).catch(err => console.error('Failed to send check-in email:', err));
      }
    },
  });

  if (!hasRole(user, 'manager')) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="d216-glass rounded-2xl p-8 text-center">
          <Shield className="w-16 h-16 text-[#727CFF] mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">Staff Access Required</h1>
          <p className="text-[#727CFF] mb-6">You need manager or admin privileges to access event check-in management.</p>
          <Button 
            onClick={() => navigate(createPageUrl("StaffDashboard"))}
            className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
          >
            Go Home
          </Button>
        </Card>
      </div>
    );
  }

  const upcomingEvents = events.filter(e => new Date(e.date) >= new Date());
  const checkedInCount = checkIns.length;
  const totalExpected = rsvps.length;
  const checkInRate = totalExpected > 0 ? Math.round((checkedInCount / totalExpected) * 100) : 0;

  const filteredRSVPs = rsvps.filter(r => 
    r.user_email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.status?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleManualCheckIn = (rsvp) => {
    manualCheckInMutation.mutate({
      event_id: selectedEvent.id,
      user_email: rsvp.user_email,
      user_name: rsvp.user_name || rsvp.user_email,
      check_in_time: new Date().toISOString(),
      check_in_method: 'manual'
    });
  };

  const exportToCSV = () => {
    const csv = [
      ['Name', 'Email', 'Check-in Time', 'Method'],
      ...checkIns.map(ci => [
        ci.user_name,
        ci.user_email,
        format(new Date(ci.check_in_time), 'MMM d, yyyy h:mm a'),
        ci.check_in_method
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `checkins-${selectedEvent?.title}-${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    a.remove();
    toast.success('Report downloaded!');
  };

  return (
    <div className="min-h-screen pb-6">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#3210FC] to-[#727CFF] px-4 py-8">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl font-bold text-white mb-2 flex items-center gap-3">
            <QrCode className="w-8 h-8" />
            Event Check-In Management
          </h1>
          <p className="text-white/90">Real-time attendance tracking and guest management</p>
        </div>
      </div>

      {/* Event Selector */}
      <div className="px-4 py-6">
        <div className="max-w-7xl mx-auto">
          <Card className="d216-glass rounded-2xl p-6 mb-6">
            <h2 className="text-lg font-semibold text-white mb-4">Select Event</h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {upcomingEvents.map((event) => (
                <motion.div
                  key={event.id}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Card 
                    className={`p-4 cursor-pointer transition-all ${
                      selectedEvent?.id === event.id
                        ? 'bg-[#3210FC] border-[#3210FC]'
                        : 'bg-white/[0.04] border-white/[0.08] hover:border-[#3210FC]/60'
                    }`}
                    onClick={() => setSelectedEvent(event)}
                  >
                    <h3 className="text-white font-semibold mb-2 line-clamp-2">{event.title}</h3>
                    <p className="text-[#727CFF] text-sm flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {format(new Date(event.date), "MMM d, yyyy • h:mm a")}
                    </p>
                    {event.location && (
                      <p className="text-[#727CFF] text-xs mt-1 flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {event.location}
                      </p>
                    )}
                  </Card>
                </motion.div>
              ))}
            </div>
          </Card>

          {selectedEvent && (
            <>
              {/* Stats Cards */}
              <div className="grid md:grid-cols-4 gap-4 mb-6">
                <Card className="bg-gradient-to-br from-green-600/20 to-transparent backdrop-blur-sm border-green-600/50 p-6">
                  <div className="flex items-center justify-between mb-2">
                    <CheckCircle className="w-8 h-8 text-green-400" />
                    <Badge className="bg-green-600">Live</Badge>
                  </div>
                  <div className="text-3xl font-bold text-white mb-1">{checkedInCount}</div>
                  <div className="text-sm text-green-300">Checked In</div>
                </Card>

                <Card className="bg-gradient-to-br from-blue-600/20 to-transparent backdrop-blur-sm border-blue-600/50 p-6">
                  <Users className="w-8 h-8 text-blue-400 mb-2" />
                  <div className="text-3xl font-bold text-white mb-1">{totalExpected}</div>
                  <div className="text-sm text-blue-300">Expected</div>
                </Card>

                <Card className="bg-gradient-to-br from-purple-600/20 to-transparent backdrop-blur-sm border-purple-600/50 p-6">
                  <TrendingUp className="w-8 h-8 text-purple-400 mb-2" />
                  <div className="text-3xl font-bold text-white mb-1">{checkInRate}%</div>
                  <div className="text-sm text-purple-300">Check-in Rate</div>
                </Card>

                <Card className="bg-gradient-to-br from-orange-600/20 to-transparent backdrop-blur-sm border-orange-600/50 p-6">
                  <Clock className="w-8 h-8 text-orange-400 mb-2" />
                  <div className="text-3xl font-bold text-white mb-1">{totalExpected - checkedInCount}</div>
                  <div className="text-sm text-orange-300">Not Yet</div>
                </Card>
              </div>

              {/* Quick Actions */}
              <div className="flex flex-wrap gap-3 mb-6">
                <Button 
                  onClick={() => setShowQRDialog(true)}
                  className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
                >
                  <QrCode className="w-4 h-4 mr-2" />
                  Show QR Code
                </Button>
                <Button 
                  onClick={() => setShowManualCheckIn(true)}
                  variant="outline"
                  className="border-white/[0.08] text-[#727CFF]"
                >
                  <UserPlus className="w-4 h-4 mr-2" />
                  Manual Check-In
                </Button>
                <Button 
                  onClick={exportToCSV}
                  variant="outline"
                  className="border-white/[0.08] text-[#727CFF]"
                  disabled={checkIns.length === 0}
                >
                  <Download className="w-4 h-4 mr-2" />
                  Export Report
                </Button>
                <Button
                  onClick={() => window.open(createPageUrl(`EventCheckInKiosk?eventId=${selectedEvent.id}`), '_blank')}
                  variant="outline"
                  className="border-amber-500/30 text-amber-300 hover:bg-amber-500/10"
                  title="Opens PIN-locked kiosk in new tab — hand a tablet to a guest"
                >
                  <Shield className="w-4 h-4 mr-2" />
                  Kiosk Mode
                </Button>
              </div>

              {/* Tabs */}
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="bg-white/[0.05] border border-white/[0.08] mb-6">
                  <TabsTrigger value="overview" className="data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-[#727CFF]">
                    Overview
                  </TabsTrigger>
                  <TabsTrigger value="checked-in" className="data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-[#727CFF]">
                    Checked In ({checkedInCount})
                  </TabsTrigger>
                  <TabsTrigger value="expected" className="data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-[#727CFF]">
                    Expected ({totalExpected})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="overview">
                  <Card className="d216-glass rounded-2xl p-6">
                    <h3 className="text-xl font-bold text-white mb-4">Recent Check-Ins</h3>
                    <div className="space-y-3">
                      {checkIns.slice(-10).reverse().map((checkIn) => (
                        <div key={checkIn.id} className="flex items-center justify-between p-3 bg-white/[0.04] rounded-lg">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#3210FC] to-[#727CFF] flex items-center justify-center">
                              <span className="text-white font-bold text-sm">
                                {checkIn.user_name?.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <div>
                              <div className="text-white font-medium">{checkIn.user_name}</div>
                              <div className="text-[#727CFF] text-sm">{checkIn.user_email}</div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-white text-sm">
                              {format(new Date(checkIn.check_in_time), "h:mm a")}
                            </div>
                            <Badge className="bg-[#3210FC]/50 text-white text-xs mt-1">
                              {checkIn.check_in_method}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                </TabsContent>

                <TabsContent value="checked-in">
                  <Card className="d216-glass rounded-2xl p-6">
                    <div className="space-y-3">
                      {checkIns.map((checkIn) => (
                        <div key={checkIn.id} className="flex items-center justify-between p-4 bg-white/[0.04] rounded-lg">
                          <div className="flex items-center gap-3">
                            <CheckCircle className="w-6 h-6 text-green-400" />
                            <div>
                              <div className="text-white font-medium">{checkIn.user_name}</div>
                              <div className="text-[#727CFF] text-sm">{checkIn.user_email}</div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-white text-sm">
                              {format(new Date(checkIn.check_in_time), "MMM d • h:mm a")}
                            </div>
                            <Badge className="bg-green-600/50 text-white text-xs mt-1">
                              {checkIn.check_in_method}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                </TabsContent>

                <TabsContent value="expected">
                  <Card className="d216-glass rounded-2xl p-6">
                    <div className="mb-4">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#727CFF]" />
                        <Input
                          placeholder="Search attendees..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-10 bg-white/[0.05] border-white/[0.08] text-white placeholder:text-white/25"
                        />
                      </div>
                    </div>
                    <div className="space-y-3">
                      {filteredRSVPs.map((rsvp) => {
                        const isCheckedIn = checkIns.some(ci => ci.user_email === rsvp.user_email);
                        return (
                          <div key={rsvp.id} className="flex items-center justify-between p-4 bg-white/[0.04] rounded-lg">
                            <div className="flex items-center gap-3">
                              <div className={`w-3 h-3 rounded-full ${isCheckedIn ? 'bg-green-400' : 'bg-orange-400'}`} />
                              <div>
                                <div className="text-white font-medium">{rsvp.user_email}</div>
                                <div className="text-[#727CFF] text-xs">
                                  {isCheckedIn ? 'Checked In' : 'Not Yet'}
                                </div>
                              </div>
                            </div>
                            {!isCheckedIn && (
                              <Button
                                size="sm"
                                onClick={() => handleManualCheckIn(rsvp)}
                                className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
                              >
                                Check In
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </Card>
                </TabsContent>
              </Tabs>
            </>
          )}
        </div>
      </div>

      {/* QR Code Dialog */}
      {showQRDialog && selectedEvent && (
        <Dialog open={showQRDialog} onOpenChange={setShowQRDialog}>
          <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-md">
            <DialogHeader>
              <DialogTitle className="text-white text-center text-2xl">Event Check-In QR Code</DialogTitle>
            </DialogHeader>
            <div className="flex flex-col items-center gap-6 py-6">
              <div className="bg-white p-6 rounded-lg">
                <img 
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=256x256&data=${encodeURIComponent(window.location.origin + createPageUrl(`EventCheckInKiosk?eventId=${selectedEvent.id}`))}`}
                  alt="Event QR Code"
                  className="w-64 h-64"
                />
              </div>
              <div className="text-center">
                <h3 className="text-white font-semibold mb-2">{selectedEvent.title}</h3>
                <p className="text-[#727CFF] text-sm">
                  Guests can scan this QR code to check in
                </p>
              </div>
              <Button
                onClick={() => window.print()}
                className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white w-full"
              >
                <Download className="w-4 h-4 mr-2" />
                Print QR Code
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}


import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { hasRole } from "@/lib/roles";
import { ArrowLeft, QrCode, Share2, Copy, DollarSign, Check } from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { toast } from "sonner";
import QRCode from "qrcode";

export default function StaffDoorSales() {
  const navigate = useNavigate();
  const [selectedEventId, setSelectedEventId] = useState("");
  const [ticketType, setTicketType] = useState("full"); // full or discount
  const [qrCodeUrl, setQrCodeUrl] = useState("");
  const [copied, setCopied] = useState(false);

  const { user } = useAuth();

  React.useEffect(() => {
    if (user && !hasRole(user, 'manager')) {
      navigate(createPageUrl("StaffDashboard"));
    }
  }, [user]);

  const { data: events } = useQuery({
    queryKey: ['ticket-events'],
    queryFn: async () => {
      const { data: allEvents } = await supabase.from('events').select('*').order('date', { ascending: false }).limit(30);
      const now = new Date();
      return (allEvents || []).filter(e => 
        new Date(e.date) >= now && 
        (e.eventbrite_url || e.eventbrite_discount_url || e.humanitix_url)
      );
    },
    initialData: [],
  });

  const selectedEvent = events.find(e => e.id === selectedEventId);

  const generateQRCode = async (url) => {
    try {
      const qr = await QRCode.toDataURL(url, {
        width: 400,
        margin: 2,
        color: {
          dark: '#3210FC',
          light: '#FFFFFF'
        }
      });
      setQrCodeUrl(qr);
    } catch (error) {
      console.error('Error generating QR code:', error);
      toast.error('Failed to generate QR code');
    }
  };

  const handleEventChange = (eventId) => {
    setSelectedEventId(eventId);
    setQrCodeUrl("");
  };

  const handleGenerateQR = () => {
    if (!selectedEvent) return;
    
    let url;
    // For Marquee events, use Humanitix
    if (selectedEvent.event_type === 'marquee' && selectedEvent.humanitix_url) {
      url = selectedEvent.humanitix_url;
    } 
    // For District House events, use Eventbrite
    else if (ticketType === "discount" && selectedEvent.eventbrite_discount_url) {
      url = selectedEvent.eventbrite_discount_url;
    } else if (selectedEvent.eventbrite_url) {
      url = selectedEvent.eventbrite_url;
    } else {
      toast.error('No ticket URL configured for this event');
      return;
    }
    
    generateQRCode(url);
  };

  const getTicketUrl = () => {
    if (!selectedEvent) return "";
    // For Marquee events, use Humanitix
    if (selectedEvent.event_type === 'marquee' && selectedEvent.humanitix_url) {
      return selectedEvent.humanitix_url;
    }
    // For District House events, use Eventbrite
    if (ticketType === "discount" && selectedEvent.eventbrite_discount_url) {
      return selectedEvent.eventbrite_discount_url;
    }
    return selectedEvent.eventbrite_url || "";
  };

  const handleCopyUrl = () => {
    const url = getTicketUrl();
    if (url) {
      navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success('URL copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleShare = async () => {
    const url = getTicketUrl();
    if (!url) return;

    if (navigator.share) {
      try {
        await navigator.share({
          title: selectedEvent.title,
          text: `Get tickets for ${selectedEvent.title}`,
          url: url
        });
      } catch (error) {
        if (error.name !== 'AbortError') {
          console.error('Error sharing:', error);
        }
      }
    } else {
      handleCopyUrl();
    }
  };

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen pt-20 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={() => navigate(createPageUrl("StaffDashboard"))}
            className="text-[#727CFF] hover:text-white mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
          <div className="flex items-center gap-4 mb-2">
            <div className="w-14 h-14 rounded-2xl bg-[#3210FC]/15 flex items-center justify-center">
              <QrCode className="w-7 h-7 text-[#727CFF]" />
            </div>
            <div>
              <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">STAFF PORTAL</p>
              <h1 className="d216-heading text-3xl font-bold text-white mb-2">Door Sales</h1>
              <p className="text-white/40 text-[15px]">Generate QR codes for Eventbrite ticket purchases</p>
            </div>
          </div>
        </div>

        {/* Event Selection */}
        <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-6 mb-6">
          <h2 className="text-xl font-bold text-white mb-4">Select Event</h2>
          
          {events.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-[#727CFF] mb-4">No events with Eventbrite URLs configured</p>
              <Button 
                onClick={() => navigate(createPageUrl("Admin"))}
                variant="outline"
                className="border-white/[0.08] text-[#727CFF]"
              >
                Configure Events
              </Button>
            </div>
          ) : (
            <>
              <Select value={selectedEventId} onValueChange={handleEventChange}>
                <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white mb-4">
                  <SelectValue placeholder="Choose an event..." />
                </SelectTrigger>
                <SelectContent>
                  {events.map(event => (
                    <SelectItem key={event.id} value={event.id}>
                      {event.title} - {format(new Date(event.date), "MMM d, yyyy")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {selectedEvent && (
                <div className="space-y-4">
                  <div className="bg-white/[0.04] rounded-lg p-4">
                    <h3 className="text-white font-semibold mb-2">{selectedEvent.title}</h3>
                    <p className="text-[#727CFF] text-sm mb-2">
                      {format(new Date(selectedEvent.date), "EEEE, MMMM d, yyyy 'at' h:mm a")}
                    </p>
                    {selectedEvent.location && (
                      <p className="text-[#727CFF] text-sm">{selectedEvent.location}</p>
                    )}
                  </div>

                  {selectedEvent.event_type !== 'marquee' && (
                    <div>
                      <label className="block text-sm text-[#727CFF] mb-2">Ticket Type</label>
                      <Select value={ticketType} onValueChange={setTicketType}>
                        <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="full">
                            <div className="flex items-center gap-2">
                              <DollarSign className="w-4 h-4" />
                              Full Price (General Public)
                            </div>
                          </SelectItem>
                          {selectedEvent.eventbrite_discount_url && (
                            <SelectItem value="discount">
                              <div className="flex items-center gap-2">
                                <DollarSign className="w-4 h-4" />
                                25% Discount (Online Members)
                              </div>
                            </SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  
                  {selectedEvent.event_type === 'marquee' && (
                    <div className="bg-purple-900/20 border border-purple-700/50 rounded-lg p-4">
                      <p className="text-purple-300 text-sm">
                        <strong>Marquee Event:</strong> Using Humanitix for ticket sales
                      </p>
                    </div>
                  )}

                  <Button 
                    onClick={handleGenerateQR}
                    className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white text-lg py-6"
                  >
                    <QrCode className="w-5 h-5 mr-2" />
                    Generate QR Code
                  </Button>
                </div>
              )}
            </>
          )}
        </Card>

        {/* QR Code Display */}
        {qrCodeUrl && selectedEvent && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-8">
              <div className="text-center mb-6">
                <Badge className="bg-[#3210FC] text-white text-lg px-4 py-2 mb-4">
                  {selectedEvent.event_type === 'marquee' 
                    ? "Humanitix Tickets" 
                    : ticketType === "discount" 
                      ? "25% Discount - Online Members" 
                      : "Full Price"}
                </Badge>
                <h3 className="text-2xl font-bold text-white mb-2">{selectedEvent.title}</h3>
                <p className="text-[#727CFF]">Scan to purchase tickets</p>
              </div>

              <div className="flex justify-center mb-6">
                <div className="bg-white p-6 rounded-2xl shadow-2xl">
                  <img src={qrCodeUrl} alt="QR Code" className="w-full max-w-sm" />
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={handleCopyUrl}
                  variant="outline"
                  className="flex-1 border-white/[0.08] text-[#727CFF] hover:bg-white/[0.04]"
                >
                  {copied ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                  {copied ? 'Copied!' : 'Copy URL'}
                </Button>
                <Button
                  onClick={handleShare}
                  variant="outline"
                  className="flex-1 border-white/[0.08] text-[#727CFF] hover:bg-white/[0.04]"
                >
                  <Share2 className="w-4 h-4 mr-2" />
                  Share
                </Button>
              </div>

              <div className="mt-6 p-4 bg-white/[0.04] rounded-lg">
                <p className="text-[#727CFF] text-sm break-all">{getTicketUrl()}</p>
              </div>
            </Card>
          </motion.div>
        )}
      </div>
    </div>
  );
}

import React, { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { X, Search, CheckCircle, User, Hash, ChevronRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

export default function ManualCheckIn({ event, rsvps, checkIns, onCheckIn, onClose }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [pinEntry, setPinEntry] = useState("");
  const [activeTab, setActiveTab] = useState("search"); // search or pin

  // Filter RSVPs based on search
  const filteredRSVPs = rsvps.filter(rsvp => {
    const alreadyCheckedIn = checkIns.some(ci => ci.user_email === rsvp.user_email);
    if (alreadyCheckedIn) return false;
    
    if (!searchQuery) return true;
    
    const query = searchQuery.toLowerCase();
    return (
      rsvp.user_email?.toLowerCase().includes(query) ||
      rsvp.user_name?.toLowerCase().includes(query)
    );
  });

  const handlePinCheckIn = () => {
    if (pinEntry.length !== 5) {
      toast.error('Please enter a 5-digit PIN');
      return;
    }

    const rsvp = rsvps.find(r => r.pin === pinEntry);
    
    if (!rsvp) {
      toast.error('Invalid PIN');
      return;
    }

    const alreadyCheckedIn = checkIns.some(ci => ci.user_email === rsvp.user_email);
    if (alreadyCheckedIn) {
      toast.error('Guest already checked in');
      return;
    }

    onCheckIn(rsvp);
    setPinEntry("");
  };

  const handleNameCheckIn = (rsvp) => {
    const alreadyCheckedIn = checkIns.some(ci => ci.user_email === rsvp.user_email);
    if (alreadyCheckedIn) {
      toast.error('Already checked in');
      return;
    }
    onCheckIn(rsvp);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl">
        <Card className="bg-[#0f0a2e] border-white/[0.08] p-6 max-h-[90vh] flex flex-col">
          {/* Header */}
          <div className="flex justify-between items-start mb-6">
            <div>
              <h2 className="text-2xl font-bold text-white mb-1">Manual Check-In</h2>
              <p className="text-[#727CFF] text-sm">{event.title}</p>
            </div>
            <Button
              size="icon"
              variant="ghost"
              onClick={onClose}
              className="text-white hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>

          {/* Tabs */}
          <div className="flex gap-2 mb-6">
            <Button
              onClick={() => setActiveTab("search")}
              variant={activeTab === "search" ? "default" : "outline"}
              className={activeTab === "search" 
                ? "flex-1 bg-[#3210FC] text-white hover:bg-[#3210FC]/90" 
                : "flex-1 border-white/[0.08] text-[#727CFF]"
              }
            >
              <Search className="w-4 h-4 mr-2" />
              Search by Name
            </Button>
            <Button
              onClick={() => setActiveTab("pin")}
              variant={activeTab === "pin" ? "default" : "outline"}
              className={activeTab === "pin" 
                ? "flex-1 bg-[#3210FC] text-white hover:bg-[#3210FC]/90" 
                : "flex-1 border-white/[0.08] text-[#727CFF]"
              }
            >
              <Hash className="w-4 h-4 mr-2" />
              Enter PIN
            </Button>
          </div>

          {/* Search Tab */}
          {activeTab === "search" && (
            <div className="flex-1 overflow-hidden flex flex-col">
              {/* Search Input */}
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#727CFF]" />
                <Input
                  placeholder="Search by name or email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 bg-white/[0.05] border-white/[0.08] text-white placeholder:text-white/25"
                  autoFocus
                />
              </div>

              {/* Guest List */}
              <div className="flex-1 overflow-y-auto space-y-2 pr-2">
                <AnimatePresence>
                  {filteredRSVPs.map((rsvp, index) => (
                    <motion.div
                      key={rsvp.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <Card 
                        className="p-4 bg-white/[0.04] border-white/[0.08] hover:bg-white/[0.05] hover:border-[#3210FC]/60 transition-all cursor-pointer"
                        onClick={() => handleNameCheckIn(rsvp)}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#3210FC] to-[#727CFF] flex items-center justify-center flex-shrink-0">
                              <User className="w-5 h-5 text-white" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-white font-medium truncate">
                                {rsvp.user_name || rsvp.user_email}
                              </p>
                              {rsvp.user_name && (
                                <p className="text-[#727CFF] text-sm truncate">{rsvp.user_email}</p>
                              )}
                              {rsvp.pin && (
                                <Badge className="bg-[#3210FC]/50 text-white text-xs mt-1">
                                  PIN: {rsvp.pin}
                                </Badge>
                              )}
                            </div>
                          </div>
                          <ChevronRight className="w-5 h-5 text-[#727CFF] flex-shrink-0" />
                        </div>
                      </Card>
                    </motion.div>
                  ))}
                </AnimatePresence>

                {filteredRSVPs.length === 0 && (
                  <div className="text-center py-12">
                    <User className="w-12 h-12 text-[#727CFF] mx-auto mb-3" />
                    <p className="text-[#727CFF]">
                      {searchQuery ? 'No guests found' : 'All guests checked in'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PIN Tab */}
          {activeTab === "pin" && (
            <div className="flex-1 flex flex-col items-center justify-center">
              <div className="w-full max-w-sm space-y-6">
                <div className="text-center">
                  <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#3210FC] to-[#727CFF] flex items-center justify-center mx-auto mb-4">
                    <Hash className="w-10 h-10 text-white" />
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2">Enter Guest PIN</h3>
                  <p className="text-[#727CFF] text-sm">Ask guest for their 5-digit check-in PIN</p>
                </div>

                <div className="space-y-4">
                  <Input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={5}
                    value={pinEntry}
                    onChange={(e) => setPinEntry(e.target.value.replace(/[^0-9]/g, ''))}
                    placeholder="● ● ● ● ●"
                    className="text-center text-3xl font-bold tracking-widest bg-white/[0.05] border-white/[0.08] text-white placeholder:text-white/25 h-16"
                    autoFocus
                  />

                  <Button
                    onClick={handlePinCheckIn}
                    disabled={pinEntry.length !== 5}
                    className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white h-12 text-lg"
                  >
                    <CheckCircle className="w-5 h-5 mr-2" />
                    Check In
                  </Button>
                </div>

                <div className="bg-white/[0.05] border border-white/[0.08] rounded-lg p-4">
                  <p className="text-[#727CFF] text-sm text-center">
                    Guests can find their PIN in their RSVP confirmation or event ticket
                  </p>
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>
    </motion.div>
  );
}
import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { hasRole } from "@/lib/roles";
import { 
  ArrowLeft, Search, Users, Star, Gift, UserCheck, 
  Calendar, MapPin, Clock, AlertCircle, Trash2, Edit, Plus
} from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { toast } from "sonner";
import EventsSectionTabs from "../components/staff/EventsSectionTabs";
import { useTonightEvent } from "@/hooks/useTonightEvent";
import { GUEST_LIMITS } from "@/lib/membership";

export default function StaffTonightList() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddVolunteer, setShowAddVolunteer] = useState(false);
  const [showAddComp, setShowAddComp] = useState(false);
  const [editingVolunteer, setEditingVolunteer] = useState(null);
  const [editingComp, setEditingComp] = useState(null);
  const [volunteerForm, setVolunteerForm] = useState({ name: "", email: "", phone: "", role: "", notes: "" });
  const [compForm, setCompForm] = useState({ name: "", email: "", phone: "", role: "VIP", notes: "" });

  const { user } = useAuth();

  React.useEffect(() => {
    if (user && !hasRole(user, 'volunteer')) {
      navigate(createPageUrl("StaffDashboard"));
    }
  }, [user]);

  const { data: tonightEvent } = useTonightEvent();

  const { data: volunteers = [] } = useQuery({
    queryKey: ['tonight-volunteers', tonightEvent?.id],
    queryFn: async () => {
      const { data } = await supabase.from('volunteers').select('*').eq('event_id', tonightEvent.id);
      return data || [];
    },
    enabled: !!tonightEvent,
  });

  const { data: comps = [] } = useQuery({
    queryKey: ['tonight-comps', tonightEvent?.id],
    queryFn: async () => {
      const { data } = await supabase.from('comps').select('*').eq('event_id', tonightEvent.id);
      return data || [];
    },
    enabled: !!tonightEvent,
  });

  const { data: rsvps = [] } = useQuery({
    queryKey: ['tonight-rsvps', tonightEvent?.id],
    queryFn: async () => {
      const { data } = await supabase.from('rsvps').select('*').eq('event_id', tonightEvent.id).eq('status', 'going');
      return data || [];
    },
    enabled: !!tonightEvent,
  });

  const { data: guestEntries = [] } = useQuery({
    queryKey: ['tonight-guests', tonightEvent?.id],
    queryFn: async () => {
      const { data } = await supabase.from('guest_entries').select('*').eq('event_id', tonightEvent.id);
      return data || [];
    },
    enabled: !!tonightEvent,
  });

  const { data: members = [] } = useQuery({
    queryKey: ['all-members'],
    queryFn: async () => {
      const { data } = await supabase.from('members').select('*');
      return data || [];
    },
  });

  const { data: checkIns = [] } = useQuery({
    queryKey: ['event-checkins', tonightEvent?.id],
    queryFn: async () => {
      const { data } = await supabase.from('event_check_ins').select('*').eq('event_id', tonightEvent.id);
      return data || [];
    },
    enabled: !!tonightEvent,
  });

  const deleteVolunteerMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('volunteers').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tonight-volunteers'] });
      toast.success('Volunteer removed');
    },
  });

  const deleteCompMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('comps').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tonight-comps'] });
      toast.success('Comp removed');
    },
  });

  const deleteRsvpMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('rsvps').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tonight-rsvps'] });
      toast.success('RSVP removed');
    },
  });

  const deleteGuestMutation = useMutation({
    mutationFn: async (guestId) => {
      const guest = guestEntries.find(g => g.id === guestId);
      if (guest) {
        const member = members.find(m => m.created_by === guest.member_email);
        if (member) {
          await supabase.rpc('decrement_guests_used', { p_member_id: member.id });
        }
      }
      const { error } = await supabase.from('guest_entries').delete().eq('id', guestId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tonight-guests'] });
      queryClient.invalidateQueries({ queryKey: ['all-members'] });
      toast.success('Guest removed and pass restored');
    },
  });

  const createVolunteerMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('volunteers').insert({
        ...data,
        event_id: tonightEvent.id,
        status: 'pending',
      }).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tonight-volunteers'] });
      setShowAddVolunteer(false);
      setEditingVolunteer(null);
      setVolunteerForm({ name: "", email: "", phone: "", role: "", notes: "" });
      toast.success('Volunteer added');
    },
    onError: (error) => toast.error(`Failed to add volunteer: ${error.message}`),
  });

  const updateVolunteerMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const { data: result, error } = await supabase.from('volunteers').update(data).eq('id', id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tonight-volunteers'] });
      setShowAddVolunteer(false);
      setEditingVolunteer(null);
      setVolunteerForm({ name: "", email: "", phone: "", role: "", notes: "" });
      toast.success('Volunteer updated');
    },
    onError: (error) => toast.error(`Failed to update: ${error.message}`),
  });

  const createCompMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('comps').insert({
        ...data,
        event_id: tonightEvent.id,
        status: 'pending',
      }).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tonight-comps'] });
      setShowAddComp(false);
      setEditingComp(null);
      setCompForm({ name: "", email: "", phone: "", role: "VIP", notes: "" });
      toast.success('Comp added');
    },
    onError: (error) => toast.error(`Failed to add comp: ${error.message}`),
  });

  const updateCompMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const { data: result, error } = await supabase.from('comps').update(data).eq('id', id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tonight-comps'] });
      setShowAddComp(false);
      setEditingComp(null);
      setCompForm({ name: "", email: "", phone: "", role: "VIP", notes: "" });
      toast.success('Comp updated');
    },
    onError: (error) => toast.error(`Failed to update: ${error.message}`),
  });

  if (!user) return null;

  if (!tonightEvent) {
    return (
      <div className="min-h-screen pt-20 p-4 md:p-6">
        <div className="max-w-4xl mx-auto">
          <EventsSectionTabs />
          <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-12 text-center">
            <AlertCircle className="w-16 h-16 text-[#727CFF] mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-3">No Event Selected</h2>
            <p className="text-[#727CFF] mb-6">
              Please select an event as "Tonight's List" from Event Management
            </p>
            <Button 
              onClick={() => navigate(createPageUrl("StaffEvents"))}
              className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
            >
              Go to Event Management
            </Button>
          </Card>
        </div>
      </div>
    );
  }

  const getMemberForEmail = (email) => {
    return members.find(m => m.created_by === email);
  };

  const memberRsvps = rsvps.filter(r => {
    const member = getMemberForEmail(r.user_email);
    return member && member.membership_tier;
  });

  const eventbriteRsvps = rsvps.filter(r => {
    const member = getMemberForEmail(r.user_email);
    return !member || !member.membership_tier;
  });

  const filterBySearch = (list, nameField, emailField = 'email') => {
    if (!searchQuery) return list;
    const query = searchQuery.toLowerCase();
    return list.filter(item => 
      item[nameField]?.toLowerCase().includes(query) ||
      item[emailField]?.toLowerCase().includes(query)
    );
  };

  const filteredVolunteers = filterBySearch(volunteers, 'name');
  const filteredComps = filterBySearch(comps, 'name');
  const filteredMemberRsvps = filterBySearch(memberRsvps, 'user_name', 'user_email');
  const filteredEventbriteRsvps = filterBySearch(eventbriteRsvps, 'user_name', 'user_email');
  const filteredGuests = filterBySearch(guestEntries, 'guest_name');

  const totalCount = volunteers.length + comps.length + memberRsvps.length + eventbriteRsvps.length + guestEntries.length;
  const checkedInCount = checkIns.length + volunteers.filter(v => v.status === 'checked_in').length + comps.filter(c => c.status === 'checked_in').length;

  const renderListSection = (title, items, Icon, type, deleteMutation) => {
    if (items.length === 0 && !searchQuery) return null; // Only hide if no items AND no search query
    if (items.length === 0 && searchQuery) { // Show section with "No results" if search query is active
      return (
        <div className="mb-6">
          <h3 className="text-xl font-bold text-white mb-3 flex items-center gap-2">
            <Icon className="w-5 h-5" />
            {title} (0)
          </h3>
          <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-8 text-center">
            <p className="text-[#727CFF]">No results found for "{searchQuery}" in {title}</p>
          </Card>
        </div>
      );
    }
    return (
      <div className="mb-6">
        <h3 className="text-xl font-bold text-white mb-3 flex items-center gap-2">
          <Icon className="w-5 h-5" />
          {title} ({items.length})
        </h3>
        {renderList(items, Icon, type, deleteMutation)}
      </div>
    );
  };

  const renderList = (items, Icon, type, deleteMutation) => {
    if (items.length === 0 && !searchQuery) { // Only show "No X on list" if no items and no search query
      return (
        <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-8 text-center">
          <p className="text-[#727CFF]">No {type}s on the list</p>
        </Card>
      );
    }
    if (items.length === 0 && searchQuery) { // Show "No results" if search query is active
      return (
        <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-8 text-center">
          <p className="text-[#727CFF]">No results found for "{searchQuery}"</p>
        </Card>
      );
    }

    return (
      <div className="grid gap-3">
        {items.map((item, index) => {
          const isCheckedIn = type === 'volunteer' ? item.status === 'checked_in' :
                              type === 'comp' ? item.status === 'checked_in' :
                              checkIns.some(c => c.user_email === item.user_email);
          
          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.02 }}
            >
              <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-4 hover:border-[#3210FC] transition-all">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 flex-1">
                    <div className="p-2 bg-white/[0.05] rounded-lg">
                      <Icon className="w-5 h-5 text-[#3210FC]" />
                    </div>
                    <div className="flex-1">
                      <p className="text-white font-semibold">
                        {type === 'guest' ? item.guest_name : 
                         type === 'member' || type === 'eventbrite' ? item.user_name :
                         item.name}
                      </p>
                      <p className="text-[#727CFF] text-sm">
                        {type === 'guest' ? `Guest of ${item.member_name}` :
                         type === 'member' || type === 'eventbrite' ? item.user_email :
                         item.email}
                      </p>
                      {type === 'member' && (() => {
                        const member = getMemberForEmail(item.user_email);
                        if (member) {
                          return (
                            <div className="flex items-center gap-2 mt-1">
                              <Badge className="bg-[#3210FC] text-white text-xs capitalize">
                                {member.membership_tier}
                              </Badge>
                              <span className="text-green-400 text-xs">
                                {Math.max(0, (GUEST_LIMITS[member.membership_tier] || 0) - (member.guests_used_this_year || 0))} guests left
                              </span>
                            </div>
                          );
                        }
                        return null;
                      })()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isCheckedIn ? (
                      <Badge className="bg-green-600 text-white">Checked In</Badge>
                    ) : (
                      <Button
                        onClick={() => navigate(createPageUrl("StaffCheckIn"))}
                        size="sm"
                        className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
                      >
                        Check In
                      </Button>
                    )}
                    {deleteMutation && (
                      <Button
                        onClick={() => {
                          if (window.confirm('Remove from list?')) {
                            deleteMutation.mutate(item.id);
                          }
                        }}
                        size="sm"
                        variant="ghost"
                        className="text-red-400 hover:text-red-300"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                    {type === 'volunteer' && (
                      <Button
                        onClick={() => {
                          setEditingVolunteer(item);
                          setVolunteerForm({ name: item.name || '', email: item.email || '', phone: item.phone || '', role: item.role || '', notes: item.notes || '' });
                          setShowAddVolunteer(true);
                        }}
                        size="sm" variant="outline" className="border-white/[0.08] text-[#727CFF]"
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                    )}
                    {type === 'comp' && (
                      <Button
                        onClick={() => {
                          setEditingComp(item);
                          setCompForm({ name: item.name || '', email: item.email || '', phone: item.phone || '', role: item.role || 'VIP', notes: item.notes || '' });
                          setShowAddComp(true);
                        }}
                        size="sm" variant="outline" className="border-white/[0.08] text-[#727CFF]"
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            </motion.div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="min-h-screen pt-20 p-4 md:p-6">
      <div className="max-w-7xl mx-auto">
        <EventsSectionTabs />
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-white mb-2">Tonight's List</h1>
        </div>

        <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-6 mb-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h2 className="text-2xl font-bold text-white mb-3">{tonightEvent.title}</h2>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-white/80">
                  <Calendar className="w-4 h-4 text-[#727CFF]" />
                  {format(new Date(tonightEvent.date), "EEEE, MMMM d, yyyy")}
                </div>
                <div className="flex items-center gap-2 text-white/80">
                  <Clock className="w-4 h-4 text-[#727CFF]" />
                  {format(new Date(tonightEvent.date), "h:mm a")}
                </div>
                {tonightEvent.location && (
                  <div className="flex items-center gap-2 text-white/80">
                    <MapPin className="w-4 h-4 text-[#727CFF]" />
                    {tonightEvent.location}
                  </div>
                )}
              </div>
            </div>
            <div className="text-center sm:text-right">
              <div className="text-4xl font-bold text-white">{totalCount}</div>
              <div className="text-sm text-[#727CFF]">Total Expected</div>
              <div className="text-2xl font-semibold text-green-400 mt-2">{checkedInCount}</div>
              <div className="text-xs text-green-300">Checked In</div>
            </div>
          </div>
        </Card>

        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-[#727CFF]" />
            <Input
              placeholder="Search by name or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-white/[0.05] border-white/[0.08] text-white placeholder:text-white/25 text-lg py-6"
            />
          </div>
        </div>

        <Tabs defaultValue="all" className="space-y-6">
          <TabsList className="bg-white/[0.05] border border-white/[0.08] grid grid-cols-3 sm:grid-cols-6 w-full">
            <TabsTrigger value="all">All ({totalCount})</TabsTrigger>
            <TabsTrigger value="volunteers">Volunteers ({volunteers.length})</TabsTrigger>
            <TabsTrigger value="comps">Comps ({comps.length})</TabsTrigger>
            <TabsTrigger value="members">Members ({memberRsvps.length})</TabsTrigger>
            <TabsTrigger value="guests">Guests ({guestEntries.length})</TabsTrigger>
            <TabsTrigger value="eventbrite">Eventbrite ({eventbriteRsvps.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="space-y-3">
            {renderListSection("Volunteers", filteredVolunteers, UserCheck, "volunteer", deleteVolunteerMutation)}
            {renderListSection("Comps", filteredComps, Gift, "comp", deleteCompMutation)}
            {renderListSection("Members", filteredMemberRsvps, Users, "member", deleteRsvpMutation)}
            {renderListSection("Member Guests", filteredGuests, Users, "guest", deleteGuestMutation)}
            {renderListSection("Eventbrite", filteredEventbriteRsvps, Star, "eventbrite", deleteRsvpMutation)}
            
            {(totalCount === 0 && !searchQuery) && (
              <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-12 text-center">
                <AlertCircle className="w-16 h-16 text-[#727CFF] mx-auto mb-4" />
                <p className="text-white/80">No one on the list yet</p>
              </Card>
            )}
            {(totalCount === 0 && searchQuery) && (
              <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-12 text-center">
                <AlertCircle className="w-16 h-16 text-[#727CFF] mx-auto mb-4" />
                <p className="text-white/80">No results found for "{searchQuery}" across all categories</p>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="volunteers">
            <div className="mb-4 flex justify-between items-center">
              <span className="text-xl font-bold text-white">Volunteers</span>
              <Button
                onClick={() => {
                  setEditingVolunteer(null);
                  setVolunteerForm({ name: "", email: "", phone: "", role: "", notes: "" });
                  setShowAddVolunteer(true);
                }}
                className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Volunteer
              </Button>
            </div>
            {renderList(filteredVolunteers, UserCheck, "volunteer", deleteVolunteerMutation)}
          </TabsContent>

          <TabsContent value="comps">
            <div className="mb-4 flex justify-between items-center">
              <span className="text-xl font-bold text-white">Comps</span>
              <Button
                onClick={() => {
                  setEditingComp(null);
                  setCompForm({ name: "", email: "", phone: "", role: "VIP", notes: "" });
                  setShowAddComp(true);
                }}
                className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Comp
              </Button>
            </div>
            {renderList(filteredComps, Gift, "comp", deleteCompMutation)}
          </TabsContent>

          <TabsContent value="members">
            <div className="mb-4">
              <span className="text-xl font-bold text-white">Members (RSVP'd)</span>
            </div>
            {renderList(filteredMemberRsvps, Users, "member", deleteRsvpMutation)}
          </TabsContent>

          <TabsContent value="guests">
            <div className="mb-4">
              <span className="text-xl font-bold text-white">Member Guests</span>
            </div>
            {renderList(filteredGuests, Users, "guest", deleteGuestMutation)}
          </TabsContent>

          <TabsContent value="eventbrite">
            <div className="mb-4">
              <span className="text-xl font-bold text-white">Eventbrite RSVPs</span>
            </div>
            {renderList(filteredEventbriteRsvps, Star, "eventbrite", deleteRsvpMutation)}
          </TabsContent>
        </Tabs>
      </div>

      {/* Add/Edit Volunteer Dialog */}
      <Dialog open={showAddVolunteer} onOpenChange={(open) => {
        setShowAddVolunteer(open);
        if (!open) { setEditingVolunteer(null); setVolunteerForm({ name: "", email: "", phone: "", role: "", notes: "" }); }
      }}>
        <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-white text-2xl">{editingVolunteer ? 'Edit Volunteer' : 'Add Volunteer'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Name *</label>
              <Input
                value={volunteerForm.name}
                onChange={(e) => setVolunteerForm({...volunteerForm, name: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white"
                placeholder="Full name"
              />
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Email *</label>
              <Input
                value={volunteerForm.email}
                onChange={(e) => setVolunteerForm({...volunteerForm, email: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white"
                placeholder="email@example.com"
              />
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Phone</label>
              <Input
                value={volunteerForm.phone}
                onChange={(e) => setVolunteerForm({...volunteerForm, phone: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white"
              />
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Role / Task</label>
              <Input
                value={volunteerForm.role}
                onChange={(e) => setVolunteerForm({...volunteerForm, role: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white"
                placeholder="Door Greeter, Setup Crew, etc."
              />
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Notes</label>
              <Input
                value={volunteerForm.notes}
                onChange={(e) => setVolunteerForm({...volunteerForm, notes: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white"
              />
            </div>
            <div className="flex gap-3 pt-4">
              <Button variant="outline" onClick={() => setShowAddVolunteer(false)} className="flex-1 border-white/[0.08] text-[#727CFF]">
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (editingVolunteer) {
                    updateVolunteerMutation.mutate({ id: editingVolunteer.id, data: volunteerForm });
                  } else {
                    createVolunteerMutation.mutate(volunteerForm);
                  }
                }}
                disabled={!volunteerForm.name || !volunteerForm.email}
                className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
              >
                {editingVolunteer ? 'Update Volunteer' : 'Add Volunteer'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add/Edit Comp Dialog */}
      <Dialog open={showAddComp} onOpenChange={(open) => {
        setShowAddComp(open);
        if (!open) { setEditingComp(null); setCompForm({ name: "", email: "", phone: "", role: "VIP", notes: "" }); }
      }}>
        <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-white text-2xl">{editingComp ? 'Edit Comp' : 'Add Comp'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Name *</label>
              <Input
                value={compForm.name}
                onChange={(e) => setCompForm({...compForm, name: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white"
                placeholder="Full name"
              />
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Email</label>
              <Input
                value={compForm.email}
                onChange={(e) => setCompForm({...compForm, email: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white"
              />
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Phone</label>
              <Input
                value={compForm.phone}
                onChange={(e) => setCompForm({...compForm, phone: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white"
              />
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Reason / Role *</label>
              <select
                value={compForm.role}
                onChange={(e) => setCompForm({...compForm, role: e.target.value})}
                className="w-full rounded-md bg-white/[0.05] border border-white/[0.08] text-white px-3 py-2 text-sm"
              >
                <option value="VIP">VIP</option>
                <option value="Press">Press</option>
                <option value="Partner">Partner</option>
                <option value="Speaker">Speaker</option>
                <option value="Sponsor">Sponsor</option>
                <option value="Staff">Staff</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Notes</label>
              <Input
                value={compForm.notes}
                onChange={(e) => setCompForm({...compForm, notes: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white"
              />
            </div>
            <div className="flex gap-3 pt-4">
              <Button variant="outline" onClick={() => setShowAddComp(false)} className="flex-1 border-white/[0.08] text-[#727CFF]">
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (editingComp) {
                    updateCompMutation.mutate({ id: editingComp.id, data: compForm });
                  } else {
                    createCompMutation.mutate(compForm);
                  }
                }}
                disabled={!compForm.name}
                className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
              >
                {editingComp ? 'Update Comp' : 'Add Comp'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
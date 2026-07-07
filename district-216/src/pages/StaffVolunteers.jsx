import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { hasRole } from "@/lib/roles";
import {
  ArrowLeft, Plus, UserCheck, Gift, Trash2,
  Search, AlertCircle, Mail, Phone, Edit
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import ImageUpload from "@/components/shared/ImageUpload";
import { useTonightEvent } from "@/hooks/useTonightEvent";
import VolunteerHubTabs from "@/components/volunteer/VolunteerHubTabs";

export default function StaffVolunteers() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [showVolunteerDialog, setShowVolunteerDialog] = useState(false); // Renamed from showAddVolunteer
  const [showAddComp, setShowAddComp] = useState(false);
  const [editingVolunteer, setEditingVolunteer] = useState(null);
  const [editingComp, setEditingComp] = useState(null);
  const [selectedMemberEmail, setSelectedMemberEmail] = useState("");

  // Volunteer form state
  const [volunteerForm, setVolunteerForm] = useState({
    name: "", email: "", phone: "", role: "", notes: "", profile_photo_url: ""
  });

  // Comp form state - extracted from handler to state for consistency if needed later
  // For now, keeping the handler logic for comps as it was not part of the change request.
  // The request implies keeping existing comp logic as-is, focusing on volunteers.

  const { user } = useAuth();

  useEffect(() => {
    if (user && !hasRole(user, 'volunteer')) {
      navigate(createPageUrl("StaffDashboard"));
    }
  }, [user]);

  const { data: tonightEvent } = useTonightEvent();

  const { data: volunteers } = useQuery({
    queryKey: ['volunteers', tonightEvent?.id],
    queryFn: async () => {
      const { data } = await supabase.from('volunteers').select('*').eq('event_id', tonightEvent.id);
      return data || [];
    },
    initialData: [],
    enabled: !!tonightEvent,
  });

  const { data: allMembers = [] } = useQuery({
    queryKey: ['all-members-for-volunteers'],
    queryFn: async () => {
      const { data } = await supabase.from('members').select('*').order('created_date', { ascending: false }).limit(1000);
      return data || [];
    },
    enabled: !!user,
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ['all-users-for-volunteers'],
    queryFn: async () => {
      const { data } = await supabase.from('users').select('*');
      return data || [];
    },
    enabled: !!user,
  });

  const { data: comps } = useQuery({
    queryKey: ['comps', tonightEvent?.id],
    queryFn: async () => {
      const { data } = await supabase.from('comps').select('*').eq('event_id', tonightEvent.id);
      return data || [];
    },
    initialData: [],
    enabled: !!tonightEvent,
  });

  const createVolunteerMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('volunteers').insert({
        ...data,
        event_id: tonightEvent.id,
        status: 'pending'
      }).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['volunteers'] });
      queryClient.invalidateQueries({ queryKey: ['tonight-volunteers'] });
      setShowVolunteerDialog(false);
      setEditingVolunteer(null);
      setVolunteerForm({ name: "", email: "", phone: "", role: "", notes: "", profile_photo_url: "" });
      toast.success('Volunteer added!');
    },
    onError: (error) => {
      toast.error(`Failed to add volunteer: ${error.message}`);
    }
  });

  const updateVolunteerMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const { data: result, error } = await supabase.from('volunteers').update(data).eq('id', id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['volunteers'] });
      queryClient.invalidateQueries({ queryKey: ['tonight-volunteers'] });
      setShowVolunteerDialog(false);
      setEditingVolunteer(null);
      setVolunteerForm({ name: "", email: "", phone: "", role: "", notes: "", profile_photo_url: "" });
      toast.success('Volunteer updated!');
    },
    onError: (error) => {
      toast.error(`Failed to update volunteer: ${error.message}`);
    }
  });

  const deleteVolunteerMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('volunteers').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['volunteers'] });
      toast.success('Volunteer removed!');
    },
  });

  const createCompMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('comps').insert({
        ...data,
        event_id: tonightEvent.id,
        status: 'pending',
        approved_by: user.email
      }).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comps'] });
      setShowAddComp(false);
      setEditingComp(null);
      toast.success('Comp added!');
    },
  });

  const updateCompMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const { data: result, error } = await supabase.from('comps').update(data).eq('id', id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comps'] });
      setShowAddComp(false);
      setEditingComp(null);
      toast.success('Comp updated!');
    },
  });

  const deleteCompMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('comps').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comps'] });
      toast.success('Comp removed!');
    },
  });

  const handleAddVolunteer = (e) => {
    e.preventDefault();
    if (!volunteerForm.name || !volunteerForm.email) { // Basic validation
      toast.error("Name and Email are required.");
      return;
    }

    if (editingVolunteer) {
      updateVolunteerMutation.mutate({ id: editingVolunteer.id, data: volunteerForm });
    } else {
      createVolunteerMutation.mutate(volunteerForm); // tonightEvent.id is handled in mutationFn
    }
  };

  const handleEditVolunteer = (volunteer) => {
    setEditingVolunteer(volunteer);
    setSelectedMemberEmail("");
    setVolunteerForm({
      name: volunteer.name || "",
      email: volunteer.email || "",
      phone: volunteer.phone || "",
      role: volunteer.role || "",
      notes: volunteer.notes || "",
      profile_photo_url: volunteer.profile_photo_url || ""
    });
    setShowVolunteerDialog(true);
  };

  const handleSelectExistingMember = (email) => {
    setSelectedMemberEmail(email);
    const selected = enrichedMemberPool.find((m) => (m.email || "").toLowerCase() === (email || "").toLowerCase());
    if (!selected) return;
    setVolunteerForm((prev) => ({
      ...prev,
      name: selected.name || prev.name,
      email: selected.email || prev.email,
      phone: selected.phone || prev.phone,
      profile_photo_url: selected.profile_photo_url || prev.profile_photo_url,
      role: prev.role || (selected.role === "member" ? "volunteer" : selected.role),
    }));
  };


  const handleAddComp = (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = {
      name: formData.get('name'),
      email: formData.get('email'),
      phone: formData.get('phone') || null,
      role: formData.get('role'),
      notes: formData.get('notes') || null
    };

    if (editingComp) {
      updateCompMutation.mutate({ id: editingComp.id, data });
    } else {
      createCompMutation.mutate(data);
    }
  };

  const memberUsersByEmail = useMemo(() => {
    const map = new Map();
    allUsers.forEach((u) => {
      if (u?.email) map.set(String(u.email).toLowerCase(), u);
    });
    return map;
  }, [allUsers]);

  const enrichedMemberPool = useMemo(() => {
    return allMembers.map((m) => {
      const email = String(m.created_by || m.email || '').toLowerCase();
      const linked = memberUsersByEmail.get(email);
      const user_role = m.role || linked?.role || 'member';
      return {
        id: m.id,
        name: m.name || linked?.full_name || email,
        email,
        phone: linked?.phone || m.phone || '',
        role: user_role,
        notes: m.bio || '',
        status: 'member',
        profile_photo_url: linked?.profile_photo_url || m.avatar_url || '',
        source: 'member',
      };
    });
  }, [allMembers, memberUsersByEmail]);

  const mergedVolunteers = useMemo(() => {
    const byEmail = new Map();
    enrichedMemberPool.forEach((p) => byEmail.set((p.email || '').toLowerCase(), p));
    volunteers.forEach((v) => {
      const email = String(v.email || '').toLowerCase();
      const base = byEmail.get(email);
      byEmail.set(email, {
        ...(base || {}),
        ...v,
        name: v.name || base?.name || '',
        email,
        role: v.role || base?.role || 'volunteer',
        phone: v.phone || base?.phone || '',
        status: v.status || 'pending',
        source: 'volunteer',
      });
    });
    return Array.from(byEmail.values());
  }, [enrichedMemberPool, volunteers]);

  const filteredVolunteers = mergedVolunteers.filter(v => {
    const matchesSearch = !searchQuery ||
      v.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.email?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesRole = roleFilter === "all" || (v.role || "member") === roleFilter;
    return matchesSearch && matchesRole;
  });

  const filteredComps = searchQuery
    ? comps.filter(c =>
        c.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.email?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : comps;

  if (!user) {
    return null;
  }

  if (!tonightEvent) {
    return (
      <div className="min-h-screen p-6">
        <div className="max-w-4xl mx-auto">
          <Button
            variant="ghost"
            onClick={() => navigate(createPageUrl("StaffDashboard"))}
            className="text-[#727CFF] hover:text-white mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
          <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-12 text-center">
            <div className="w-16 h-16 rounded-2xl bg-white/[0.04] flex items-center justify-center mx-auto mb-5">
              <AlertCircle className="w-8 h-8 text-[#727CFF]" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-3">No Event Selected</h2>
            <p className="text-[#727CFF] mb-6">
              Please select an event as &ldquo;Tonight&apos;s List&rdquo; from Event Management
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

  return (
    <div className="min-h-screen pt-20 p-4 md:p-6">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={() => navigate(createPageUrl("StaffDashboard"))}
            className="text-[#727CFF] hover:text-white mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
          <VolunteerHubTabs active="tonight" />
          <div className="flex items-center gap-4 mb-2">
            <div className="w-14 h-14 rounded-2xl bg-[#3210FC]/15 flex items-center justify-center">
              <UserCheck className="w-7 h-7 text-[#727CFF]" />
            </div>
            <div>
              <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">STAFF PORTAL</p>
              <h1 className="d216-heading text-3xl font-bold text-white mb-2">Volunteers & Comps</h1>
              <p className="text-white/40 text-[15px]">{tonightEvent.title}</p>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-6 text-center">
            <UserCheck className="w-8 h-8 text-[#3210FC] mx-auto mb-2" />
            <div className="text-3xl font-bold text-white">{filteredVolunteers.length}</div>
            <div className="text-sm text-[#727CFF]">Volunteers</div>
          </Card>
          <Card className="bg-gradient-to-br from-purple-900/20 to-transparent border-purple-700/50 p-6 text-center">
            <Gift className="w-8 h-8 text-purple-400 mx-auto mb-2" />
            <div className="text-3xl font-bold text-white">{comps.length}</div>
            <div className="text-sm text-purple-300">Comps</div>
          </Card>
        </div>

        {/* Search */}
        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-[#727CFF]" />
          <Input
            placeholder="Search by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-white/[0.05] border-white/[0.08] text-white"
          />
        </div>

        {/* Tabs */}
        <Tabs defaultValue="volunteers" className="space-y-6">
          <TabsList className="bg-white/[0.04] border border-white/[0.06] rounded-xl p-1 grid grid-cols-2 w-full">
            <TabsTrigger value="volunteers" className="rounded-lg data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/40">People ({filteredVolunteers.length})</TabsTrigger>
            <TabsTrigger value="comps" className="rounded-lg data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/40">Comps ({comps.length})</TabsTrigger>
          </TabsList>

          {/* Volunteers Tab */}
          <TabsContent value="volunteers" className="space-y-4">
            <div className="flex gap-2 flex-wrap">
              {[
                { key: "all", label: "All" },
                { key: "member", label: "Member" },
                { key: "volunteer", label: "Volunteer" },
                { key: "manager", label: "Manager" },
                { key: "admin", label: "Admin" },
              ].map((r) => (
                <button
                  key={r.key}
                  onClick={() => setRoleFilter(r.key)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all ${
                    roleFilter === r.key
                      ? "bg-[#3210FC] text-white"
                      : "bg-white/[0.04] text-white/50 hover:text-white hover:bg-white/[0.08]"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <Button
              onClick={() => {
                setEditingVolunteer(null); // Ensure we're adding
                setSelectedMemberEmail("");
                setVolunteerForm({ name: "", email: "", phone: "", role: "", notes: "", profile_photo_url: "" }); // Reset form
                setShowVolunteerDialog(true);
              }}
              className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
            >
              <Plus className="w-5 h-5 mr-2" />
              Add Volunteer
            </Button>

            {filteredVolunteers.length === 0 ? (
              <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-12 text-center">
                <div className="w-16 h-16 rounded-2xl bg-white/[0.04] flex items-center justify-center mx-auto mb-5">
                  <UserCheck className="w-8 h-8 text-[#727CFF] opacity-50" />
                </div>
                <p className="text-white/40 text-[15px]">No volunteers yet</p>
              </Card>
            ) : (
              <div className="space-y-3">
                {filteredVolunteers.map((v, index) => (
                  <motion.div
                    key={v.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.02 }}
                  >
                    <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="text-white font-semibold text-lg mb-1">{v.name}</h3>
                          <div className="space-y-1">
                            {v.email && (
                              <div className="flex items-center gap-2 text-[#727CFF] text-sm">
                                <Mail className="w-3 h-3" />
                                {v.email}
                              </div>
                            )}
                            {v.phone && (
                              <div className="flex items-center gap-2 text-[#727CFF] text-sm">
                                <Phone className="w-3 h-3" />
                                {v.phone}
                              </div>
                            )}
                            {v.role && (
                              <Badge variant="outline" className="border-[#3210FC] text-[#3210FC] mt-2">
                                {v.role}
                              </Badge>
                            )}
                            {v.status === 'checked_in' && (
                              <Badge className="bg-green-600 text-white mt-2">Checked In</Badge>
                            )}
                            {v.notes && (
                              <p className="text-[#727CFF] text-xs mt-2">Notes: {v.notes}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEditVolunteer(v)}
                            className="border-white/[0.08] text-[#727CFF]"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (window.confirm('Are you sure you want to remove this volunteer?')) {
                                deleteVolunteerMutation.mutate(v.id);
                              }
                            }}
                            className="text-red-400 hover:text-red-300"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Comps Tab */}
          <TabsContent value="comps" className="space-y-4">
            <Button
              onClick={() => {
                setEditingComp(null); // Ensure we're adding, not editing
                setShowAddComp(true);
              }}
              className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
            >
              <Plus className="w-5 h-5 mr-2" />
              Add Comp
            </Button>

            {filteredComps.length === 0 ? (
              <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-12 text-center">
                <Gift className="w-16 h-16 text-[#727CFF] mx-auto mb-4 opacity-50" />
                <p className="text-white/80">No comps yet</p>
              </Card>
            ) : (
              <div className="space-y-3">
                {filteredComps.map((c, index) => (
                  <motion.div
                    key={c.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.02 }}
                  >
                    <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="text-white font-semibold text-lg mb-1">{c.name}</h3>
                          <div className="space-y-1">
                            {c.email && (
                              <div className="flex items-center gap-2 text-[#727CFF] text-sm">
                                <Mail className="w-3 h-3" />
                                {c.email}
                              </div>
                            )}
                            {c.phone && (
                              <div className="flex items-center gap-2 text-[#727CFF] text-sm">
                                <Phone className="w-3 h-3" />
                                {c.phone}
                              </div>
                            )}
                            <div className="flex items-center gap-2 mt-2">
                              {c.role && (
                                <Badge variant="outline" className="border-purple-500 text-purple-400">
                                  {c.role}
                                </Badge>
                              )}
                              {c.status === 'checked_in' && (
                                <Badge className="bg-green-600 text-white">Checked In</Badge>
                              )}
                            </div>
                            {c.approved_by && (
                              <p className="text-[#727CFF] text-xs mt-2">Approved by: {c.approved_by}</p>
                            )}
                            {c.notes && (
                              <p className="text-[#727CFF] text-xs mt-1">Notes: {c.notes}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingComp(c);
                              setShowAddComp(true);
                            }}
                            className="border-white/[0.08] text-[#727CFF]"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (window.confirm('Are you sure you want to remove this comp?')) {
                                deleteCompMutation.mutate(c.id);
                              }
                            }}
                            className="text-red-400 hover:text-red-300"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Add/Edit Volunteer Dialog */}
        <Dialog open={showVolunteerDialog} onOpenChange={(open) => {
          setShowVolunteerDialog(open);
          if (!open) {
            setEditingVolunteer(null); // Clear editing state when dialog closes
            setSelectedMemberEmail("");
            setVolunteerForm({ name: "", email: "", phone: "", role: "", notes: "", profile_photo_url: "" }); // Reset form
          }
        }}>
          <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-2xl">
            <DialogHeader>
              <DialogTitle className="text-white text-xl">
                {editingVolunteer ? 'Edit Volunteer' : 'Add New Volunteer'}
              </DialogTitle>
            </DialogHeader>
            
            <form onSubmit={handleAddVolunteer} className="space-y-4">
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Profile Photo</label>
                <ImageUpload
                  value={volunteerForm.profile_photo_url}
                  onChange={(url) => setVolunteerForm({...volunteerForm, profile_photo_url: url})}
                  label="Upload Headshot"
                />
              </div>

              {!editingVolunteer && (
                <div>
                  <label className="block text-sm text-[#727CFF] mb-2">Add from Existing Member</label>
                  <Select value={selectedMemberEmail} onValueChange={handleSelectExistingMember}>
                    <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                      <SelectValue placeholder="Select member to auto-fill details..." />
                    </SelectTrigger>
                    <SelectContent>
                      {enrichedMemberPool
                        .filter((m) => m.email)
                        .map((m) => (
                          <SelectItem key={m.id} value={m.email}>
                            {m.name} ({m.email})
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Full Name *</label>
                <Input
                  value={volunteerForm.name}
                  onChange={(e) => setVolunteerForm({...volunteerForm, name: e.target.value})}
                  placeholder="Full name"
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[#727CFF] mb-2">Email *</label>
                  <Input
                    type="email"
                    value={volunteerForm.email}
                    onChange={(e) => setVolunteerForm({...volunteerForm, email: e.target.value})}
                    placeholder="volunteer@example.com"
                    className="bg-white/[0.05] border-white/[0.08] text-white"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm text-[#727CFF] mb-2">Phone</label>
                  <Input
                    type="tel"
                    value={volunteerForm.phone}
                    onChange={(e) => setVolunteerForm({...volunteerForm, phone: e.target.value})}
                    placeholder="(555) 123-4567"
                    className="bg-white/[0.05] border-white/[0.08] text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Role/Task</label>
                <Input
                  value={volunteerForm.role}
                  onChange={(e) => setVolunteerForm({...volunteerForm, role: e.target.value})}
                  placeholder="Door Greeter, Setup Crew, etc."
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Notes</label>
                <Textarea
                  value={volunteerForm.notes}
                  onChange={(e) => setVolunteerForm({...volunteerForm, notes: e.target.value})}
                  placeholder="Additional notes..."
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  rows={3}
                />
              </div>

              <div className="flex gap-3 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowVolunteerDialog(false);
                    setEditingVolunteer(null);
                    setSelectedMemberEmail("");
                    setVolunteerForm({ name: "", email: "", phone: "", role: "", notes: "", profile_photo_url: "" });
                  }}
                  className="flex-1 border-white/[0.08] text-[#727CFF]"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
                >
                  {editingVolunteer ? 'Update Volunteer' : 'Add Volunteer'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Add/Edit Comp Dialog */}
        <Dialog open={showAddComp} onOpenChange={(open) => {
          setShowAddComp(open);
          if (!open) setEditingComp(null); // Clear editing state when dialog closes
        }}>
          <DialogContent className="bg-[#0f0a2e] border-white/[0.08]">
            <DialogHeader>
              <DialogTitle className="text-white">
                {editingComp ? 'Edit Comp' : 'Add Comp'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddComp} className="space-y-4">
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Name *</label>
                <Input
                  name="name"
                  defaultValue={editingComp?.name}
                  placeholder="Full name"
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Email</label>
                <Input
                  name="email"
                  type="email"
                  defaultValue={editingComp?.email}
                  placeholder="guest@example.com"
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Phone</label>
                <Input
                  name="phone"
                  type="tel"
                  defaultValue={editingComp?.phone}
                  placeholder="(555) 123-4567"
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Reason / Role *</label>
                <Select name="role" defaultValue={editingComp?.role} required>
                  <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                    <SelectValue placeholder="Select reason..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="VIP">VIP</SelectItem>
                    <SelectItem value="Press">Press</SelectItem>
                    <SelectItem value="Partner">Partner</SelectItem>
                    <SelectItem value="Speaker">Speaker</SelectItem>
                    <SelectItem value="Sponsor">Sponsor</SelectItem>
                    <SelectItem value="Staff">Staff</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Notes</label>
                <Textarea
                  name="notes"
                  defaultValue={editingComp?.notes}
                  placeholder="Additional notes..."
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  rows={3}
                />
              </div>

              <Button type="submit" className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white">
                {editingComp ? 'Update Comp' : 'Add Comp'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
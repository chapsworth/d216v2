import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { hasRole } from "@/lib/roles";
import { ArrowLeft, MapPin, Plus, Edit, Trash2, Phone, Mail, User, Accessibility, Car, Users, CheckCircle2, XCircle } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";

export default function StaffVenues() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showDialog, setShowDialog] = useState(false);
  const [editingVenue, setEditingVenue] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    address: "",
    city: "",
    state: "",
    zip_code: "",
    capacity: "",
    venue_type: "external",
    description: "",
    contact_name: "",
    contact_phone: "",
    contact_email: "",
    parking_info: "",
    accessibility_notes: "",
    is_active: true
  });

  const { user } = useAuth();

  React.useEffect(() => {
    if (user && !hasRole(user, 'manager')) {
      navigate(createPageUrl("StaffDashboard"));
    }
  }, [user]);

  const { data: venues = [] } = useQuery({
    queryKey: ['venues'],
    queryFn: async () => {
      const { data } = await supabase.from('venues').select('*').order('created_date', { ascending: false });
      return data || [];
    },
    enabled: !!user,
  });

  const { data: events = [] } = useQuery({
    queryKey: ['events-with-venues'],
    queryFn: async () => {
      const { data } = await supabase.from('events').select('*').order('date', { ascending: false }).limit(100);
      return data || [];
    },
    enabled: !!user,
  });

  const createVenueMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('venues').insert(data).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['venues'] });
      setShowDialog(false);
      resetForm();
      toast.success('Venue created successfully');
    },
  });

  const updateVenueMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const { data: result, error } = await supabase.from('venues').update(data).eq('id', id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['venues'] });
      setShowDialog(false);
      setEditingVenue(null);
      resetForm();
      toast.success('Venue updated successfully');
    },
  });

  const deleteVenueMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('venues').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['venues'] });
      toast.success('Venue deleted successfully');
    },
  });

  const resetForm = () => {
    setFormData({
      name: "",
      address: "",
      city: "",
      state: "",
      zip_code: "",
      capacity: "",
      venue_type: "external",
      description: "",
      contact_name: "",
      contact_phone: "",
      contact_email: "",
      parking_info: "",
      accessibility_notes: "",
      is_active: true
    });
  };

  const handleAdd = () => {
    resetForm();
    setEditingVenue(null);
    setShowDialog(true);
  };

  const handleEdit = (venue) => {
    setEditingVenue(venue);
    setFormData({
      name: venue.name || "",
      address: venue.address || "",
      city: venue.city || "",
      state: venue.state || "",
      zip_code: venue.zip_code || "",
      capacity: venue.capacity || "",
      venue_type: venue.venue_type || "external",
      description: venue.description || "",
      contact_name: venue.contact_name || "",
      contact_phone: venue.contact_phone || "",
      contact_email: venue.contact_email || "",
      parking_info: venue.parking_info || "",
      accessibility_notes: venue.accessibility_notes || "",
      is_active: venue.is_active !== undefined ? venue.is_active : true
    });
    setShowDialog(true);
  };

  const handleDelete = (venue) => {
    const eventCount = events.filter(e => e.venue_id === venue.id).length;
    const message = eventCount > 0 
      ? `Delete "${venue.name}"? This venue is used by ${eventCount} event(s).`
      : `Delete "${venue.name}"?`;
    
    if (window.confirm(message)) {
      deleteVenueMutation.mutate(venue.id);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const submitData = {
      ...formData,
      capacity: formData.capacity ? parseInt(formData.capacity) : undefined
    };

    if (editingVenue) {
      updateVenueMutation.mutate({ id: editingVenue.id, data: submitData });
    } else {
      createVenueMutation.mutate(submitData);
    }
  };

  const getEventCount = (venueId) => {
    return events.filter(e => e.venue_id === venueId).length;
  };

  const filteredVenues = venues.filter(v => {
    if (!searchTerm) return true;
    const search = searchTerm.toLowerCase();
    return v.name?.toLowerCase().includes(search) ||
           v.city?.toLowerCase().includes(search) ||
           v.address?.toLowerCase().includes(search);
  });

  const venueTypeColors = {
    district_house: "bg-[#3210FC] text-white",
    marquee: "bg-purple-600 text-white",
    external: "bg-blue-600 text-white",
    online: "bg-cyan-600 text-white"
  };

  if (!user) return null;

  return (
    <div className="min-h-screen pt-20 p-4 md:p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={() => navigate(createPageUrl("StaffDashboard"))}
            className="text-[#727CFF] hover:text-white mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
          
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#3210FC]/15 flex items-center justify-center">
                <MapPin className="w-7 h-7 text-[#727CFF]" />
              </div>
              <div>
                <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">STAFF PORTAL</p>
                <h1 className="d216-heading text-3xl font-bold text-white mb-2">Venue Management</h1>
                <p className="text-white/40 text-[15px]">Manage event locations and venues</p>
              </div>
            </div>
            
            <Button
              onClick={handleAdd}
              className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Venue
            </Button>
          </div>

          <Input
            placeholder="Search venues by name, city, or address..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="bg-white/[0.05] border-white/[0.08] text-white placeholder:text-white/25"
          />
        </div>

        {filteredVenues.length === 0 ? (
          <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-white/[0.04] flex items-center justify-center mx-auto mb-5">
              <MapPin className="w-8 h-8 text-[#727CFF]" />
            </div>
            <p className="text-white/40 text-[15px]">{searchTerm ? 'No venues matching your search' : 'No venues yet'}</p>
            <Button onClick={handleAdd} className="mt-4 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white">
              <Plus className="w-4 h-4 mr-2" />
              Add First Venue
            </Button>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredVenues.map((venue, idx) => (
              <motion.div
                key={venue.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
              >
                <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-5 h-full flex flex-col">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <h3 className="text-lg font-bold text-white mb-1">{venue.name}</h3>
                      <Badge className={`${venueTypeColors[venue.venue_type]} capitalize text-xs`}>
                        {venue.venue_type.replace('_', ' ')}
                      </Badge>
                    </div>
                    {venue.is_active ? (
                      <CheckCircle2 className="w-5 h-5 text-green-500" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-500" />
                    )}
                  </div>

                  <div className="space-y-2 mb-4 flex-1">
                    <div className="flex items-start gap-2 text-sm text-white/80">
                      <MapPin className="w-4 h-4 text-[#727CFF] mt-0.5 shrink-0" />
                      <div>
                        <div>{venue.address}</div>
                        <div>{venue.city}{venue.state && `, ${venue.state}`} {venue.zip_code}</div>
                      </div>
                    </div>

                    {venue.capacity && (
                      <div className="flex items-center gap-2 text-sm text-white/80">
                        <Users className="w-4 h-4 text-[#727CFF]" />
                        <span>Capacity: {venue.capacity}</span>
                      </div>
                    )}

                    {venue.contact_name && (
                      <div className="flex items-center gap-2 text-sm text-white/80">
                        <User className="w-4 h-4 text-[#727CFF]" />
                        <span>{venue.contact_name}</span>
                      </div>
                    )}

                    {venue.contact_phone && (
                      <div className="flex items-center gap-2 text-sm text-white/80">
                        <Phone className="w-4 h-4 text-[#727CFF]" />
                        <span>{venue.contact_phone}</span>
                      </div>
                    )}

                    {venue.contact_email && (
                      <div className="flex items-center gap-2 text-sm text-white/80">
                        <Mail className="w-4 h-4 text-[#727CFF]" />
                        <span className="truncate">{venue.contact_email}</span>
                      </div>
                    )}

                    <div className="pt-2 border-t border-white/[0.08]">
                      <div className="text-xs text-[#727CFF]">
                        {getEventCount(venue.id)} event(s) using this venue
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={() => handleEdit(venue)}
                      variant="outline"
                      size="sm"
                      className="flex-1 border-white/[0.08] text-[#727CFF]"
                    >
                      <Edit className="w-3 h-3 mr-1" />
                      Edit
                    </Button>
                    <Button
                      onClick={() => handleDelete(venue)}
                      variant="outline"
                      size="sm"
                      className="border-red-500/50 text-red-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white text-xl">
              {editingVenue ? 'Edit Venue' : 'Add New Venue'}
            </DialogTitle>
          </DialogHeader>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-sm text-[#727CFF] mb-2">Venue Name *</label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  placeholder="The District House"
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  required
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm text-[#727CFF] mb-2">Address *</label>
                <Input
                  value={formData.address}
                  onChange={(e) => setFormData({...formData, address: e.target.value})}
                  placeholder="123 Main St"
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">City *</label>
                <Input
                  value={formData.city}
                  onChange={(e) => setFormData({...formData, city: e.target.value})}
                  placeholder="New York"
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">State</label>
                <Input
                  value={formData.state}
                  onChange={(e) => setFormData({...formData, state: e.target.value})}
                  placeholder="NY"
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">ZIP Code</label>
                <Input
                  value={formData.zip_code}
                  onChange={(e) => setFormData({...formData, zip_code: e.target.value})}
                  placeholder="10001"
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Venue Type *</label>
                <Select value={formData.venue_type} onValueChange={(value) => setFormData({...formData, venue_type: value})}>
                  <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="district_house">District House</SelectItem>
                    <SelectItem value="marquee">Marquee Venue</SelectItem>
                    <SelectItem value="external">External Venue</SelectItem>
                    <SelectItem value="online">Online/Virtual</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Capacity</label>
                <Input
                  type="number"
                  value={formData.capacity}
                  onChange={(e) => setFormData({...formData, capacity: e.target.value})}
                  placeholder="100"
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Contact Name</label>
                <Input
                  value={formData.contact_name}
                  onChange={(e) => setFormData({...formData, contact_name: e.target.value})}
                  placeholder="John Doe"
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Contact Phone</label>
                <Input
                  value={formData.contact_phone}
                  onChange={(e) => setFormData({...formData, contact_phone: e.target.value})}
                  placeholder="(555) 123-4567"
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Contact Email</label>
                <Input
                  type="email"
                  value={formData.contact_email}
                  onChange={(e) => setFormData({...formData, contact_email: e.target.value})}
                  placeholder="contact@venue.com"
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm text-[#727CFF] mb-2">Description</label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  placeholder="Venue description and amenities..."
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  rows={3}
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm text-[#727CFF] mb-2">Parking Info</label>
                <Textarea
                  value={formData.parking_info}
                  onChange={(e) => setFormData({...formData, parking_info: e.target.value})}
                  placeholder="Street parking available, lot nearby..."
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  rows={2}
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm text-[#727CFF] mb-2">Accessibility Notes</label>
                <Textarea
                  value={formData.accessibility_notes}
                  onChange={(e) => setFormData({...formData, accessibility_notes: e.target.value})}
                  placeholder="Wheelchair accessible, elevator available..."
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  rows={2}
                />
              </div>

              <div className="md:col-span-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({...formData, is_active: e.target.checked})}
                  className="w-4 h-4"
                />
                <label className="text-sm text-white/80">Venue is active</label>
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowDialog(false);
                  setEditingVenue(null);
                  resetForm();
                }}
                className="flex-1 border-white/[0.08] text-[#727CFF]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
                disabled={createVenueMutation.isPending || updateVenueMutation.isPending}
              >
                {editingVenue ? 'Update Venue' : 'Create Venue'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
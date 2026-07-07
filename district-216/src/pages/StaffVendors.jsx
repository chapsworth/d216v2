
import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { hasRole } from "@/lib/roles";
import {
  ArrowLeft, Package, Clock, CheckCircle,
  AlertCircle, Search, Plus, Trash2, Edit
} from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useTonightEvent } from "@/hooks/useTonightEvent";

export default function StaffVendors() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [showCheckIn, setShowCheckIn] = useState(false);
  const [selectedVendorId, setSelectedVendorId] = useState("");
  const [editingCheckIn, setEditingCheckIn] = useState(null);

  const { user } = useAuth();

  React.useEffect(() => {
    if (user && !hasRole(user, 'manager')) {
      navigate(createPageUrl("StaffDashboard"));
    }
  }, [user]);

  const { data: tonightEvent } = useTonightEvent();

  const { data: vendors } = useQuery({
    queryKey: ['all-vendors'],
    queryFn: async () => {
      const { data } = await supabase.from('vendors').select('*').eq('is_active', true);
      return data || [];
    },
    initialData: [],
  });

  const { data: vendorCheckIns } = useQuery({
    queryKey: ['vendor-checkins', tonightEvent?.id],
    queryFn: async () => {
      const { data } = await supabase.from('vendor_check_ins').select('*').eq('event_id', tonightEvent.id);
      return data || [];
    },
    initialData: [],
    enabled: !!tonightEvent,
  });

  const checkInMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('vendor_check_ins').insert({
        ...data,
        event_id: tonightEvent.id,
        check_in_time: new Date().toISOString(),
        status: 'checked_in'
      }).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor-checkins'] });
      setShowCheckIn(false);
      setSelectedVendorId("");
      setEditingCheckIn(null); // Clear editing state after successful check-in
      toast.success('Vendor checked in!');
    },
  });

  const updateCheckInMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const { data: result, error } = await supabase.from('vendor_check_ins').update(data).eq('id', id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor-checkins'] });
      setShowCheckIn(false);
      setEditingCheckIn(null); // Clear editing state after successful update
      toast.success('Vendor updated!');
    },
  });

  const deleteCheckInMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('vendor_check_ins').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor-checkins'] });
      toast.success('Vendor check-in removed');
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }) => {
      const { data: result, error } = await supabase.from('vendor_check_ins').update({
        status,
        check_out_time: status === 'checked_out' ? new Date().toISOString() : null
      }).eq('id', id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor-checkins'] });
      toast.success('Status updated!');
    },
  });

  const handleCheckIn = (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const vendorIdToUse = editingCheckIn ? editingCheckIn.vendor_id : selectedVendorId;
    const vendor = vendors.find(v => v.id === vendorIdToUse);

    const data = {
      vendor_id: vendorIdToUse,
      vendor_name: vendor?.name,
      contact_person: formData.get('contact_person'),
      setup_location: formData.get('setup_location'),
      equipment_notes: formData.get('equipment_notes') || null
    };

    if (editingCheckIn) {
      updateCheckInMutation.mutate({ id: editingCheckIn.id, data });
    } else {
      checkInMutation.mutate(data);
    }
  };

  if (!user) {
    return null;
  }

  if (!tonightEvent || tonightEvent.event_type !== 'marquee') {
    return (
      <div className="min-h-screen p-4 md:p-6">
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
            <h2 className="text-2xl font-bold text-white mb-3">Marquee Events Only</h2>
            <p className="text-[#727CFF] mb-6">
              Vendor check-in is only available for Marquee events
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

  const filteredCheckIns = searchQuery
    ? vendorCheckIns.filter(v =>
        v.vendor_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.contact_person?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : vendorCheckIns;

  const statusGroups = {
    pending: filteredCheckIns.filter(v => v.status === 'pending'),
    checked_in: filteredCheckIns.filter(v => v.status === 'checked_in'),
    setup_complete: filteredCheckIns.filter(v => v.status === 'setup_complete'),
    checked_out: filteredCheckIns.filter(v => v.status === 'checked_out')
  };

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
          <div className="flex items-center gap-4 mb-2">
            <div className="w-14 h-14 rounded-2xl bg-[#3210FC]/15 flex items-center justify-center">
              <Package className="w-7 h-7 text-[#727CFF]" />
            </div>
            <div>
              <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">STAFF PORTAL</p>
              <h1 className="d216-heading text-3xl font-bold text-white mb-2">Vendor Check-In</h1>
              <p className="text-white/40 text-[15px]">{tonightEvent.title}</p>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-4 text-center">
            <div className="text-2xl font-bold text-white">{vendorCheckIns.length}</div>
            <div className="text-sm text-[#727CFF]">Total</div>
          </Card>
          <Card className="bg-gradient-to-br from-yellow-900/20 to-transparent border-yellow-700/50 p-4 text-center">
            <div className="text-2xl font-bold text-white">{statusGroups.pending.length}</div>
            <div className="text-sm text-yellow-300">Pending</div>
          </Card>
          <Card className="bg-gradient-to-br from-blue-900/20 to-transparent border-blue-700/50 p-4 text-center">
            <div className="text-2xl font-bold text-white">{statusGroups.checked_in.length}</div>
            <div className="text-sm text-blue-300">Checked In</div>
          </Card>
          <Card className="bg-gradient-to-br from-green-900/20 to-transparent border-green-700/50 p-4 text-center">
            <div className="text-2xl font-bold text-white">{statusGroups.setup_complete.length}</div>
            <div className="text-sm text-green-300">Setup Done</div>
          </Card>
        </div>

        {/* Search and Add */}
        <div className="flex gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-[#727CFF]" />
            <Input
              placeholder="Search vendors..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-white/[0.05] border-white/[0.08] text-white"
            />
          </div>
          <Button
            onClick={() => {
              setEditingCheckIn(null);
              setSelectedVendorId(""); // Ensure no vendor is pre-selected for new check-in
              setShowCheckIn(true);
            }}
            className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
          >
            <Plus className="w-5 h-5 mr-2" />
            Check In Vendor
          </Button>
        </div>

        {/* Vendor List */}
        <div className="space-y-3">
          {filteredCheckIns.length === 0 ? (
            <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-12 text-center">
              <div className="w-16 h-16 rounded-2xl bg-white/[0.04] flex items-center justify-center mx-auto mb-5">
                <Package className="w-8 h-8 text-[#727CFF] opacity-50" />
              </div>
              <p className="text-white/40 text-[15px]">No vendors checked in yet</p>
            </Card>
          ) : (
            filteredCheckIns.map((vendor, index) => (
              <motion.div
                key={vendor.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.02 }}
              >
                <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-6 hover:border-[#3210FC] transition-all">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-start gap-4 flex-1">
                      <div className="p-3 bg-white/[0.05] rounded-lg">
                        <Package className="w-6 h-6 text-[#3210FC]" />
                      </div>
                      <div className="flex-1">
                        <h3 className="text-xl font-bold text-white mb-2">{vendor.vendor_name}</h3>
                        <div className="space-y-1 text-sm">
                          <p className="text-white/80">
                            Contact: {vendor.contact_person}
                          </p>
                          {vendor.setup_location && (
                            <p className="text-[#727CFF]">
                              Location: {vendor.setup_location}
                            </p>
                          )}
                          <div className="flex items-center gap-2 text-[#727CFF]">
                            <Clock className="w-4 h-4" />
                            Checked in: {format(new Date(vendor.check_in_time), "h:mm a")}
                          </div>
                          {vendor.equipment_notes && (
                            <p className="text-[#727CFF] text-xs mt-2">
                              Notes: {vendor.equipment_notes}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <Badge className={
                        vendor.status === 'pending' ? 'bg-yellow-600' :
                        vendor.status === 'checked_in' ? 'bg-blue-600' :
                        vendor.status === 'setup_complete' ? 'bg-green-600' :
                        'bg-gray-600'
                      }>
                        {vendor.status.replace('_', ' ').toUpperCase()}
                      </Badge>

                      <div className="flex gap-2">
                        <Select
                          value={vendor.status}
                          onValueChange={(status) => updateStatusMutation.mutate({ id: vendor.id, status })}
                        >
                          <SelectTrigger className="w-36 bg-white/[0.05] border-white/[0.08] text-white text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="pending">Pending</SelectItem>
                            <SelectItem value="checked_in">Checked In</SelectItem>
                            <SelectItem value="setup_complete">Setup Complete</SelectItem>
                            <SelectItem value="checked_out">Checked Out</SelectItem>
                          </SelectContent>
                        </Select>

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingCheckIn(vendor);
                            setSelectedVendorId(vendor.vendor_id); // Set for the dialog's Select
                            setShowCheckIn(true);
                          }}
                          className="border-white/[0.08] text-[#727CFF] p-2 h-auto"
                        >
                          <Edit className="w-4 h-4" />
                        </Button>

                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            if (window.confirm('Are you sure you want to remove this vendor check-in?')) {
                              deleteCheckInMutation.mutate(vendor.id);
                            }
                          }}
                          className="text-red-400 hover:text-red-300 p-2 h-auto"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))
          )}
        </div>

        {/* Check In / Edit Dialog */}
        <Dialog open={showCheckIn} onOpenChange={(open) => {
          setShowCheckIn(open);
          if (!open) { // When closing, reset editing state
            setEditingCheckIn(null);
            setSelectedVendorId("");
          }
        }}>
          <DialogContent className="bg-[#0f0a2e] border-white/[0.08]">
            <DialogHeader>
              <DialogTitle className="text-white">
                {editingCheckIn ? 'Edit Vendor Check-In' : 'Check In Vendor'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCheckIn} className="space-y-4">
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Vendor *</label>
                <Select
                  value={selectedVendorId}
                  onValueChange={setSelectedVendorId}
                  required
                >
                  <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                    <SelectValue placeholder="Select vendor..." />
                  </SelectTrigger>
                  <SelectContent>
                    {vendors.map(v => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.name} - {v.category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Contact Person *</label>
                <Input
                  name="contact_person"
                  defaultValue={editingCheckIn?.contact_person || ""}
                  placeholder="Name of person checking in"
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Setup Location *</label>
                <Input
                  name="setup_location"
                  defaultValue={editingCheckIn?.setup_location || ""}
                  placeholder="e.g., Booth 12, Main Hall"
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Equipment Notes</label>
                <Input
                  name="equipment_notes"
                  defaultValue={editingCheckIn?.equipment_notes || ""}
                  placeholder="Special equipment or requirements"
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                />
              </div>

              <Button
                type="submit"
                className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
                disabled={checkInMutation.isPending || updateCheckInMutation.isPending}
              >
                {editingCheckIn ? 'Update Vendor' : 'Check In Vendor'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

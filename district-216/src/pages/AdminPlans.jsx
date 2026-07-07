
import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Crown, Plus, Edit, Trash2, Shield, Check, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { hasRole } from "@/lib/roles";
import ImageUpload from "../components/shared/ImageUpload";

export default function AdminPlans() {
  const [showForm, setShowForm] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { user } = useAuth();

  const { data: plans, isLoading } = useQuery({
    queryKey: ['subscription-plans'],
    queryFn: async () => {
      const { data } = await supabase.from('subscription_plans').select('*').order('sort_order', { ascending: true });
      return data || [];
    },
    initialData: [],
  });

  const isAdmin = hasRole(user, 'admin');

  const createPlanMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('subscription_plans').insert(data).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription-plans'] });
      setShowForm(false);
      setEditingPlan(null);
      toast.success('Plan created!');
    },
  });

  const updatePlanMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const { data: result, error } = await supabase.from('subscription_plans').update(data).eq('id', id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription-plans'] });
      setShowForm(false);
      setEditingPlan(null);
      toast.success('Plan updated!');
    },
  });

  const deletePlanMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('subscription_plans').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription-plans'] });
      toast.success('Plan deleted!');
    },
  });

  const createDefaultPlansMutation = useMutation({
    mutationFn: async () => {
      const defaultPlans = [
        {
          name: "Online Members",
          tier_id: "online",
          description: "Online Community & Curriculum with the added benefit of discount codes to all District216 Events.",
          monthly_price: 19.99,
          yearly_price: 199,
          features: [
            "Access to D216 Online Community",
            "District House Events (25% Off)",
            "Marquee Events (50% Off)",
            "Guest Tickets for Marquee Events (50% Off)",
            "Access to Online Curriculum",
            "Concierge Service Discount"
          ],
          image_url: "https://app.district216.com/wp-content/uploads/2025/01/District216_Header_OnlineMember-1.jpg",
          is_active: true,
          is_popular: false,
          sort_order: 1
        },
        {
          name: "TDH Members",
          tier_id: "tdh",
          description: "Select evenings at The District House, 50% off Marquee Events, and access the online community & curriculum.",
          monthly_price: 64.99,
          yearly_price: 649,
          features: [
            "Access to The District House (3 Events / Month)",
            "Guest Tickets to The District House (6 / Year)",
            "Marquee Events (50% Off)",
            "Guest Tickets for Marquee Events (50% Off)",
            "Access to Online Curriculum",
            "Concierge Service Discount"
          ],
          image_url: "https://app.district216.com/wp-content/uploads/2025/01/District216_Header_TDHMember-1.jpg",
          is_active: true,
          is_popular: true,
          sort_order: 2
        },
        {
          name: "Marquee Members",
          tier_id: "marquee",
          description: "All Marquee Events, all evenings at The District House, co-create an evening, and access the online curriculum.",
          monthly_price: 140,
          yearly_price: 1499,
          features: [
            "Priority Attendance of Marquee Events",
            "Guest Tickets to Marquee Events (4 / Year)",
            "Unlimited Access to The District House",
            "Guest Tickets to The District House (8 / Year)",
            "Sponsorship Discount (10%)",
            "Access to Online Curriculum",
            "Concierge Service Discount"
          ],
          image_url: "https://app.district216.com/wp-content/uploads/2025/01/District216_Header_MarqueeMember-1.jpg",
          is_active: true,
          is_popular: false,
          sort_order: 3
        },
        {
          name: "Business Members",
          tier_id: "business",
          description: "Access to all Marquee Events, evenings at The District House, co-create an evening, bring guests and be promoted!",
          monthly_price: 299,
          yearly_price: 2999,
          features: [
            "Priority Attendance of Marquee Events (+3 Representatives)",
            "Guest Tickets to Marquee Events (4 / Year)",
            "Unlimited Access to The District House (+3 Representatives)",
            "Guest Tickets to The District House (12 / Year)",
            "Co-Created Evening (1 / Year)",
            "Featured Journal, Newsletter & Social Media Posts",
            "Sponsorship Discount (30%)",
            "Access to Online Curriculum",
            "Concierge Service Discount"
          ],
          image_url: "https://app.district216.com/wp-content/uploads/2025/01/District216_Header_BusinessMember-1.jpg",
          is_active: true,
          is_popular: false,
          sort_order: 4
        }
      ];

      for (const plan of defaultPlans) {
        const { error } = await supabase.from('subscription_plans').insert(plan);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['subscription-plans'] });
      toast.success('Default plans created!');
    },
  });

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="d216-glass rounded-2xl p-8 text-center">
          <Shield className="w-16 h-16 text-[#727CFF] mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">Access Denied</h1>
          <p className="text-[#727CFF] mb-6">Only admins can manage subscription plans.</p>
          <Button onClick={() => navigate(createPageUrl("StaffDashboard"))} className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white">
            Go Home
          </Button>
        </Card>
      </div>
    );
  }

  const PlanFormDialog = () => {
    const [formData, setFormData] = useState({
      name: editingPlan?.name || '',
      tier_id: editingPlan?.tier_id || 'online',
      description: editingPlan?.description || '',
      monthly_price: editingPlan?.monthly_price || '',
      yearly_price: editingPlan?.yearly_price || '',
      features: editingPlan?.features?.join('\n') || '',
      image_url: editingPlan?.image_url || '',
      is_active: editingPlan?.is_active ?? true,
      is_popular: editingPlan?.is_popular ?? false,
      sort_order: editingPlan?.sort_order || 0
    });

    const handleSubmit = (e) => {
      e.preventDefault();
      const planData = {
        ...formData,
        monthly_price: parseFloat(formData.monthly_price),
        yearly_price: parseFloat(formData.yearly_price),
        features: formData.features.split('\n').filter(Boolean),
        sort_order: parseInt(formData.sort_order) || 0
      };

      if (editingPlan) {
        updatePlanMutation.mutate({ id: editingPlan.id, data: planData });
      } else {
        createPlanMutation.mutate(planData);
      }
    };

    return (
      <Dialog open={showForm} onOpenChange={(open) => {
        setShowForm(open);
        if (!open) setEditingPlan(null);
      }}>
        <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-white text-2xl">
              {editingPlan ? 'Edit Plan' : 'Create Plan'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Plan Name *</label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white"
                placeholder="Online Member"
                required
              />
            </div>

            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Tier ID *</label>
              <Select value={formData.tier_id} onValueChange={(val) => setFormData({...formData, tier_id: val})}>
                <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="online">Online</SelectItem>
                  <SelectItem value="tdh">TDH</SelectItem>
                  <SelectItem value="marquee">Marquee</SelectItem>
                  <SelectItem value="business">Business</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Description</label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({...formData, description: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white h-20"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Monthly Price ($) *</label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.monthly_price}
                  onChange={(e) => setFormData({...formData, monthly_price: e.target.value})}
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Yearly Price ($) *</label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.yearly_price}
                  onChange={(e) => setFormData({...formData, yearly_price: e.target.value})}
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Features (one per line)</label>
              <Textarea
                value={formData.features}
                onChange={(e) => setFormData({...formData, features: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white h-32 font-mono text-sm"
                placeholder="Access to online community&#10;Priority event access&#10;Exclusive content"
              />
            </div>

            <ImageUpload
              value={formData.image_url}
              onChange={(url) => setFormData({...formData, image_url: url})}
              label="Plan Image"
            />

            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Sort Order</label>
              <Input
                type="number"
                value={formData.sort_order}
                onChange={(e) => setFormData({...formData, sort_order: e.target.value})}
                className="bg-white/[0.05] border-white/[0.08] text-white"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({...formData, is_active: e.target.checked})}
                  className="w-4 h-4"
                />
                <label htmlFor="is_active" className="text-sm text-white/80">Plan is active</label>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_popular"
                  checked={formData.is_popular}
                  onChange={(e) => setFormData({...formData, is_popular: e.target.checked})}
                  className="w-4 h-4"
                />
                <label htmlFor="is_popular" className="text-sm text-white/80">Mark as popular</label>
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowForm(false);
                  setEditingPlan(null);
                }}
                className="flex-1 border-white/[0.08] text-[#727CFF]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createPlanMutation.isPending || updatePlanMutation.isPending}
                className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
              >
                {editingPlan ? 'Update' : 'Create'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    );
  };

  return (
    <div className="py-6 px-4 pb-24">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-start mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2 flex items-center gap-3">
              <Crown className="w-8 h-8 text-[#3210FC]" />
              Subscription Plans
            </h1>
            <p className="text-[#727CFF]">Manage membership plans and pricing</p>
          </div>
          <div className="flex gap-3">
            {plans.length === 0 && (
              <Button
                onClick={() => createDefaultPlansMutation.mutate()}
                disabled={createDefaultPlansMutation.isPending}
                variant="outline"
                className="border-white/[0.08] text-[#727CFF]"
              >
                <Sparkles className="w-4 h-4 mr-2" />
                Create Default Plans
              </Button>
            )}
            <Button
              onClick={() => {
                setEditingPlan(null);
                setShowForm(true);
              }}
              className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Plan
            </Button>
          </div>
        </div>

        {/* Plans Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {plans.map((plan, index) => (
            <motion.div
              key={plan.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card className="d216-glass rounded-2xl overflow-hidden relative">
                {plan.is_popular && (
                  <div className="absolute top-3 right-3 z-10">
                    <Badge className="bg-gradient-to-r from-yellow-500 to-orange-500 text-white border-0">
                      POPULAR
                    </Badge>
                  </div>
                )}

                {/* Image */}
                {plan.image_url && (
                  <div className="relative h-32 overflow-hidden">
                    <img src={plan.image_url} alt={plan.name} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0f0a2e] to-transparent" />
                  </div>
                )}

                <div className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="text-xl font-bold text-white mb-1">{plan.name}</h3>
                      <Badge className="bg-[#3210FC]/50 text-white text-xs capitalize">
                        {plan.tier_id}
                      </Badge>
                    </div>
                  </div>

                  {plan.description && (
                    <p className="text-white/80 text-sm mb-4">{plan.description}</p>
                  )}

                  <div className="space-y-2 mb-4">
                    <div className="flex justify-between text-sm">
                      <span className="text-[#727CFF]">Monthly:</span>
                      <span className="text-white font-bold">${plan.monthly_price.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-[#727CFF]">Yearly:</span>
                      <span className="text-white font-bold">${plan.yearly_price.toFixed(2)}</span>
                    </div>
                  </div>

                  {plan.features && plan.features.length > 0 && (
                    <div className="mb-4">
                      <p className="text-xs text-[#727CFF] mb-2">Features:</p>
                      <ul className="space-y-1">
                        {plan.features.map((feature, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs text-white/80">
                            <Check className="w-3 h-3 text-green-400 flex-shrink-0 mt-0.5" />
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex items-center gap-2 mb-4">
                    <Badge className={plan.is_active ? 'bg-green-600' : 'bg-gray-600'}>
                      {plan.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                    <span className="text-xs text-[#727CFF]">Order: {plan.sort_order}</span>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingPlan(plan);
                        setShowForm(true);
                      }}
                      className="flex-1 border-white/[0.08] text-[#727CFF] hover:bg-white/[0.04]"
                    >
                      <Edit className="w-4 h-4 mr-1" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (confirm('Delete this plan?')) {
                          deletePlanMutation.mutate(plan.id);
                        }
                      }}
                      className="border-red-700 text-red-400 hover:bg-red-900/30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>

        {plans.length === 0 && !isLoading && (
          <div className="text-center py-20">
            <Crown className="w-16 h-16 text-[#727CFF] mx-auto mb-4" />
            <p className="text-white/80 text-xl mb-4">No subscription plans yet</p>
            <Button
              onClick={() => createDefaultPlansMutation.mutate()}
              disabled={createDefaultPlansMutation.isPending}
              className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
            >
              <Sparkles className="w-4 h-4 mr-2" />
              Create Default Plans
            </Button>
          </div>
        )}

        {showForm && <PlanFormDialog />}
      </div>
    </div>
  );
}

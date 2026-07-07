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
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { 
  Store, ExternalLink, Search, Plus, Edit, Trash2, 
  ShoppingBag, Coffee, Utensils, Sparkles, Heart, Palette
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import ImageUpload from "../components/shared/ImageUpload";

export default function Marketplace() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [showVendorForm, setShowVendorForm] = useState(false);
  const [editingVendor, setEditingVendor] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    logo_url: "",
    banner_url: "",
    category: "food",
    menu_url: "",
    contact_email: "",
    contact_phone: "",
    tags: [],
    featured: false
  });

  const queryClient = useQueryClient();

  const { user } = useAuth();

  const { data: vendors, isLoading } = useQuery({
    queryKey: ['vendors'],
    queryFn: async () => {
      const { data } = await supabase.from('vendors').select('*').order('created_date', { ascending: false });
      return data || [];
    },
    initialData: [],
  });

  const createVendorMutation = useMutation({
    mutationFn: async (data) => {
      const { data: result, error } = await supabase.from('vendors').insert(data).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendors'] });
      setShowVendorForm(false);
      resetForm();
      toast.success('Vendor added successfully!');
    },
  });

  const updateVendorMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const { data: result, error } = await supabase.from('vendors').update(data).eq('id', id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendors'] });
      setShowVendorForm(false);
      setEditingVendor(null);
      resetForm();
      toast.success('Vendor updated successfully!');
    },
  });

  const deleteVendorMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('vendors').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendors'] });
      toast.success('Vendor deleted successfully!');
    },
  });

  const isAdmin = user?.role === 'admin';

  const categories = [
    { value: "all", label: "All", icon: Store },
    { value: "food", label: "Food", icon: Utensils },
    { value: "beverage", label: "Beverage", icon: Coffee },
    { value: "merchandise", label: "Merchandise", icon: ShoppingBag },
    { value: "wellness", label: "Wellness", icon: Sparkles },
    { value: "art", label: "Art", icon: Palette },
  ];

  const filteredVendors = vendors.filter(vendor => {
    const matchesCategory = activeCategory === "all" || vendor.category === activeCategory;
    const matchesSearch = !searchQuery || 
      vendor.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      vendor.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      vendor.tags?.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch && vendor.is_active;
  });

  const featuredVendors = filteredVendors.filter(v => v.featured);
  const regularVendors = filteredVendors.filter(v => !v.featured);

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      logo_url: "",
      banner_url: "",
      category: "food",
      menu_url: "",
      contact_email: "",
      contact_phone: "",
      tags: [],
      featured: false
    });
  };

  const handleEdit = (vendor) => {
    setEditingVendor(vendor);
    setFormData(vendor);
    setShowVendorForm(true);
  };

  const handleSubmit = () => {
    if (!formData.name || !formData.menu_url) {
      toast.error('Please fill in required fields');
      return;
    }

    if (editingVendor) {
      updateVendorMutation.mutate({ id: editingVendor.id, data: formData });
    } else {
      createVendorMutation.mutate(formData);
    }
  };

  const getCategoryIcon = (category) => {
    const cat = categories.find(c => c.value === category);
    return cat ? cat.icon : Store;
  };

  return (
    <div className="d216-page-bottom">
      {/* Header */}
      <div className="px-4 lg:px-8 pt-8 pb-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#3210FC]/15 flex items-center justify-center">
                <Store className="w-7 h-7 text-[#727CFF]" />
              </div>
              <div>
                <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">DISTRICT 216</p>
                <h1 className="d216-heading text-3xl font-bold text-white mb-2">Marketplace</h1>
                <p className="text-white/40 text-[15px]">Discover local vendors and their offerings</p>
              </div>
            </div>
            {isAdmin && (
              <Button
                onClick={() => {
                  resetForm();
                  setEditingVendor(null);
                  setShowVendorForm(true);
                }}
                className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white font-semibold"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Vendor
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 lg:px-8 py-6 max-w-7xl mx-auto">
        {/* Search */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#727CFF]" />
            <Input
              placeholder="Search vendors..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 bg-white/[0.05] border-white/[0.08] text-white placeholder:text-white/25"
            />
          </div>
        </div>

        {/* Category Tabs */}
        <Tabs value={activeCategory} onValueChange={setActiveCategory} className="mb-8">
          <TabsList className="bg-white/[0.04] border border-white/[0.06] rounded-xl w-full flex-wrap h-auto p-1">
            {categories.map((cat) => {
              const Icon = cat.icon;
              return (
                <TabsTrigger 
                  key={cat.value}
                  value={cat.value} 
                  className="rounded-lg data-[state=active]:bg-[#3210FC] data-[state=active]:text-white text-white/40 flex-1 min-w-[80px]"
                >
                  <Icon className="w-4 h-4 mr-1" />
                  {cat.label}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>

        {/* Featured Vendors */}
        {featuredVendors.length > 0 && (
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-white mb-4 flex items-center gap-2">
              <Sparkles className="w-6 h-6 text-[#3210FC]" />
              Featured Vendors
            </h2>
            <div className="grid md:grid-cols-2 gap-4">
              {featuredVendors.map((vendor, index) => (
                <VendorCard 
                  key={vendor.id} 
                  vendor={vendor} 
                  isAdmin={isAdmin}
                  onEdit={handleEdit}
                  onDelete={() => deleteVendorMutation.mutate(vendor.id)}
                  index={index}
                  featured
                />
              ))}
            </div>
          </div>
        )}

        {/* Regular Vendors */}
        {regularVendors.length > 0 && (
          <div>
            {featuredVendors.length > 0 && (
              <h2 className="text-2xl font-bold text-white mb-4">All Vendors</h2>
            )}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {regularVendors.map((vendor, index) => (
                <VendorCard 
                  key={vendor.id} 
                  vendor={vendor} 
                  isAdmin={isAdmin}
                  onEdit={handleEdit}
                  onDelete={() => deleteVendorMutation.mutate(vendor.id)}
                  index={index}
                />
              ))}
            </div>
          </div>
        )}

        {filteredVendors.length === 0 && !isLoading && (
          <div className="text-center py-20">
            <Store className="w-16 h-16 text-[#727CFF] mx-auto mb-4" />
            <p className="text-white/80 text-lg mb-2">No vendors found</p>
            <p className="text-[#727CFF] text-sm">
              {searchQuery ? 'Try adjusting your search' : 'Check back soon for new vendors'}
            </p>
          </div>
        )}
      </div>

      {/* Vendor Form Dialog */}
      {showVendorForm && (
        <Dialog open={showVendorForm} onOpenChange={setShowVendorForm}>
          <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-white text-2xl">
                {editingVendor ? 'Edit Vendor' : 'Add New Vendor'}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Vendor Name *</label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  placeholder="Enter vendor name"
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Description</label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  className="bg-white/[0.05] border-white/[0.08] text-white h-24"
                  placeholder="Describe the vendor..."
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Category *</label>
                <Select 
                  value={formData.category} 
                  onValueChange={(value) => setFormData({...formData, category: value})}
                >
                  <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="food">Food</SelectItem>
                    <SelectItem value="beverage">Beverage</SelectItem>
                    <SelectItem value="merchandise">Merchandise</SelectItem>
                    <SelectItem value="service">Service</SelectItem>
                    <SelectItem value="wellness">Wellness</SelectItem>
                    <SelectItem value="art">Art</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Menu/Website URL *</label>
                <Input
                  value={formData.menu_url}
                  onChange={(e) => setFormData({...formData, menu_url: e.target.value})}
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  placeholder="https://example.com/menu"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[#727CFF] mb-2">Contact Email</label>
                  <Input
                    value={formData.contact_email}
                    onChange={(e) => setFormData({...formData, contact_email: e.target.value})}
                    className="bg-white/[0.05] border-white/[0.08] text-white"
                    placeholder="email@example.com"
                  />
                </div>
                <div>
                  <label className="block text-sm text-[#727CFF] mb-2">Contact Phone</label>
                  <Input
                    value={formData.contact_phone}
                    onChange={(e) => setFormData({...formData, contact_phone: e.target.value})}
                    className="bg-white/[0.05] border-white/[0.08] text-white"
                    placeholder="(555) 123-4567"
                  />
                </div>
              </div>

              <ImageUpload
                value={formData.logo_url}
                onChange={(url) => setFormData({...formData, logo_url: url})}
                label="Logo"
              />

              <ImageUpload
                value={formData.banner_url}
                onChange={(url) => setFormData({...formData, banner_url: url})}
                label="Banner Image"
              />

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Tags (comma separated)</label>
                <Input
                  value={formData.tags?.join(', ') || ''}
                  onChange={(e) => setFormData({...formData, tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean)})}
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  placeholder="organic, local, vegan"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="featured"
                  checked={formData.featured}
                  onChange={(e) => setFormData({...formData, featured: e.target.checked})}
                  className="w-4 h-4"
                />
                <label htmlFor="featured" className="text-white text-sm">
                  Mark as Featured
                </label>
              </div>

              <div className="flex gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowVendorForm(false);
                    setEditingVendor(null);
                    resetForm();
                  }}
                  className="flex-1 border-white/[0.08] text-[#727CFF]"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSubmit}
                  className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
                  disabled={createVendorMutation.isPending || updateVendorMutation.isPending}
                >
                  {editingVendor ? 'Update Vendor' : 'Add Vendor'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function VendorCard({ vendor, isAdmin, onEdit, onDelete, index, featured }) {
  const Icon = getCategoryIcon(vendor.category);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
    >
      <Card className={`overflow-hidden border-white/[0.08] d216-glass hover:border-[#3210FC] transition-all group ${featured ? 'ring-2 ring-[#3210FC]' : ''}`}>
        {/* Banner */}
        {vendor.banner_url && (
          <div className="relative h-32 overflow-hidden">
            <img src={vendor.banner_url} alt={vendor.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0f0a2e] to-transparent" />
            {featured && (
              <Badge className="absolute top-2 right-2 bg-gradient-to-r from-yellow-500 to-orange-500 text-white border-0">
                <Sparkles className="w-3 h-3 mr-1" />
                Featured
              </Badge>
            )}
          </div>
        )}

        <div className="p-4">
          {/* Logo & Name */}
          <div className="flex items-start gap-3 mb-3">
            {vendor.logo_url ? (
              <img src={vendor.logo_url} alt={vendor.name} className="w-12 h-12 rounded-lg object-cover flex-shrink-0" />
            ) : (
              <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#3210FC] to-[#727CFF] flex items-center justify-center flex-shrink-0">
                <Icon className="w-6 h-6 text-white" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-bold text-white truncate">{vendor.name}</h3>
              <Badge className="bg-[#3210FC]/50 text-white text-xs border-0 capitalize">
                {vendor.category}
              </Badge>
            </div>
          </div>

          {/* Description */}
          {vendor.description && (
            <p className="text-white/80 text-sm mb-3 line-clamp-2">
              {vendor.description}
            </p>
          )}

          {/* Tags */}
          {vendor.tags && vendor.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-3">
              {vendor.tags.slice(0, 3).map((tag, i) => (
                <Badge key={i} variant="outline" className="border-white/[0.08] text-[#727CFF] text-xs">
                  {tag}
                </Badge>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2">
            <a 
              href={vendor.menu_url} 
              target="_blank" 
              rel="noopener noreferrer"
              className="flex-1"
            >
              <Button className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white">
                <ExternalLink className="w-4 h-4 mr-2" />
                View Menu
              </Button>
            </a>
            {isAdmin && (
              <>
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => onEdit(vendor)}
                  className="border-white/[0.08] text-[#727CFF]"
                >
                  <Edit className="w-4 h-4" />
                </Button>
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => {
                    if (confirm('Delete this vendor?')) {
                      onDelete();
                    }
                  }}
                  className="border-red-500/50 text-red-400 hover:bg-red-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </>
            )}
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

function getCategoryIcon(category) {
  const icons = {
    food: Utensils,
    beverage: Coffee,
    merchandise: ShoppingBag,
    wellness: Sparkles,
    art: Palette,
  };
  return icons[category] || Store;
}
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
  ArrowLeft, Package, Star, Search, Plus, Trash2, Edit,
  Mail, Phone, Globe, Eye, EyeOff
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";

const CATEGORIES = ["food", "beverage", "merchandise", "service", "wellness", "art"];
const CATEGORY_COLORS = {
  food: "bg-orange-500/20 text-orange-300 border-orange-500/30",
  beverage: "bg-blue-500/20 text-blue-300 border-blue-500/30",
  merchandise: "bg-purple-500/20 text-purple-300 border-purple-500/30",
  service: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
  wellness: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  art: "bg-pink-500/20 text-pink-300 border-pink-500/30",
};

const EMPTY_FORM = {
  name: "", description: "", category: "food", menu_url: "",
  contact_email: "", contact_phone: "", logo_url: "", banner_url: "",
  is_active: true, featured: false, tags: "",
};

export default function VendorManagement() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingVendor, setEditingVendor] = useState(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [filterCategory, setFilterCategory] = useState("all");

  React.useEffect(() => {
    if (user && !hasRole(user, "manager")) {
      navigate(createPageUrl("StaffDashboard"));
    }
  }, [user]);

  const { data: vendors = [], isLoading } = useQuery({
    queryKey: ["vendors-management"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("vendors")
        .select("*")
        .order("name", { ascending: true })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
    enabled: !!user,
  });

  const saveMutation = useMutation({
    mutationFn: async (formData) => {
      const payload = {
        ...formData,
        tags: formData.tags
          ? formData.tags.split(",").map((t) => t.trim()).filter(Boolean)
          : [],
      };
      if (editingVendor) {
        const { error } = await supabase.from("vendors").update(payload).eq("id", editingVendor.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("vendors").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vendors-management"] });
      setShowForm(false);
      setEditingVendor(null);
      setForm({ ...EMPTY_FORM });
      toast.success(editingVendor ? "Vendor updated!" : "Vendor created!");
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from("vendors").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vendors-management"] });
      toast.success("Vendor deleted");
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, is_active }) => {
      const { error } = await supabase.from("vendors").update({ is_active }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["vendors-management"] }),
  });

  const toggleFeaturedMutation = useMutation({
    mutationFn: async ({ id, featured }) => {
      const { error } = await supabase.from("vendors").update({ featured }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["vendors-management"] }),
  });

  const openEdit = (v) => {
    setEditingVendor(v);
    setForm({
      name: v.name || "",
      description: v.description || "",
      category: v.category || "food",
      menu_url: v.menu_url || "",
      contact_email: v.contact_email || "",
      contact_phone: v.contact_phone || "",
      logo_url: v.logo_url || "",
      banner_url: v.banner_url || "",
      is_active: v.is_active !== false,
      featured: v.featured || false,
      tags: Array.isArray(v.tags) ? v.tags.join(", ") : "",
    });
    setShowForm(true);
  };

  const filtered = vendors.filter((v) => {
    if (filterCategory !== "all" && v.category !== filterCategory) return false;
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      v.name?.toLowerCase().includes(q) ||
      v.category?.toLowerCase().includes(q) ||
      v.contact_email?.toLowerCase().includes(q)
    );
  });

  const activeCount = vendors.filter((v) => v.is_active !== false).length;
  const featuredCount = vendors.filter((v) => v.featured).length;
  const updateField = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  const handleSave = () => {
    if (!form.name) { toast.error("Vendor name is required"); return; }
    if (!form.category) { toast.error("Category is required"); return; }
    if (!form.menu_url) { toast.error("Menu/website URL is required"); return; }
    saveMutation.mutate(form);
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate(createPageUrl("StaffDashboard"))}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-white">Vendor Management</h1>
          <p className="text-sm text-gray-400">Manage marketplace vendors and listings</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="p-4 bg-white/5 border-white/10">
          <p className="text-xs text-gray-400 uppercase">Total</p>
          <p className="text-2xl font-bold text-white">{vendors.length}</p>
        </Card>
        <Card className="p-4 bg-white/5 border-white/10">
          <p className="text-xs text-gray-400 uppercase">Active</p>
          <p className="text-2xl font-bold text-emerald-400">{activeCount}</p>
        </Card>
        <Card className="p-4 bg-white/5 border-white/10">
          <p className="text-xs text-gray-400 uppercase">Featured</p>
          <p className="text-2xl font-bold text-amber-400">{featuredCount}</p>
        </Card>
      </div>

      {/* Actions bar */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search vendors..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-white/5 border-white/10 text-white"
          />
        </div>
        <Button
          onClick={() => { setEditingVendor(null); setForm({ ...EMPTY_FORM }); setShowForm(true); }}
          className="bg-gradient-to-r from-[#3210FC] to-[#727CFF]"
        >
          <Plus className="h-4 w-4 mr-2" /> Add Vendor
        </Button>
      </div>

      {/* Category filter */}
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => setFilterCategory("all")}
          className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
            filterCategory === "all"
              ? "bg-[#3210FC] text-white"
              : "bg-white/5 text-gray-400 hover:bg-white/10"
          }`}
        >
          All
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setFilterCategory(cat)}
            className={`px-3 py-1 rounded-full text-xs font-semibold capitalize transition-colors ${
              filterCategory === cat
                ? CATEGORY_COLORS[cat]?.replace("/20", "/40") || "bg-[#3210FC] text-white"
                : "bg-white/5 text-gray-400 hover:bg-white/10"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Vendor list */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-white">Vendors ({filtered.length})</h2>

        {isLoading && <p className="text-gray-400">Loading vendors...</p>}

        {filtered.map((v) => (
          <motion.div
            key={v.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Card
              className={`p-4 bg-white/5 border-white/10 hover:bg-white/10 transition-colors ${
                v.is_active === false ? "opacity-50" : ""
              }`}
            >
              <div className="flex justify-between items-start">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-white font-semibold text-base truncate">{v.name}</h3>
                    {v.featured && <Star className="h-4 w-4 text-amber-400 fill-amber-400 shrink-0" />}
                  </div>
                  {v.description && (
                    <p className="text-gray-400 text-sm mt-1 line-clamp-2">{v.description}</p>
                  )}
                  <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                    {v.contact_email && (
                      <span className="flex items-center gap-1">
                        <Mail className="h-3 w-3" /> {v.contact_email}
                      </span>
                    )}
                    {v.contact_phone && (
                      <span className="flex items-center gap-1">
                        <Phone className="h-3 w-3" /> {v.contact_phone}
                      </span>
                    )}
                    {v.menu_url && (
                      <a
                        href={v.menu_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 hover:text-[#727CFF] transition-colors"
                      >
                        <Globe className="h-3 w-3" /> Website
                      </a>
                    )}
                  </div>
                  <div className="flex gap-2 mt-2 flex-wrap">
                    <Badge className={`text-xs border ${CATEGORY_COLORS[v.category] || "bg-gray-500/20 text-gray-300"}`}>
                      {v.category}
                    </Badge>
                    {v.is_active === false && (
                      <Badge className="text-xs bg-red-500/20 text-red-300 border border-red-500/30">Inactive</Badge>
                    )}
                    {Array.isArray(v.tags) &&
                      v.tags.slice(0, 3).map((tag) => (
                        <Badge key={tag} className="text-xs bg-white/5 text-gray-300 border border-white/10">
                          {tag}
                        </Badge>
                      ))}
                  </div>
                </div>
              </div>

              <div className="flex gap-2 mt-3 flex-wrap">
                <Button
                  size="sm"
                  variant={v.featured ? "default" : "outline"}
                  onClick={() => toggleFeaturedMutation.mutate({ id: v.id, featured: !v.featured })}
                  className="text-xs"
                >
                  {v.featured ? "★ Featured" : "☆ Feature"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => toggleActiveMutation.mutate({ id: v.id, is_active: v.is_active === false })}
                  className="text-xs"
                >
                  {v.is_active !== false ? (
                    <><Eye className="h-3 w-3 mr-1" /> Active</>
                  ) : (
                    <><EyeOff className="h-3 w-3 mr-1" /> Inactive</>
                  )}
                </Button>
                <Button size="sm" variant="outline" onClick={() => openEdit(v)} className="text-xs">
                  <Edit className="h-3 w-3 mr-1" /> Edit
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    if (confirm(`Delete "${v.name}"?`)) {
                      deleteMutation.mutate(v.id);
                    }
                  }}
                  className="text-xs"
                >
                  <Trash2 className="h-3 w-3 mr-1" /> Delete
                </Button>
              </div>
            </Card>
          </motion.div>
        ))}

        {!isLoading && filtered.length === 0 && (
          <Card className="p-12 bg-white/5 border-white/10 text-center">
            <Package className="h-12 w-12 mx-auto text-gray-500 mb-3" />
            <p className="text-gray-400">No vendors found</p>
          </Card>
        )}
      </div>

      {/* Add/Edit Vendor Dialog */}
      <Dialog open={showForm} onOpenChange={(open) => { if (!open) { setShowForm(false); setEditingVendor(null); } }}>
        <DialogContent className="bg-[#1a1145] border-white/10 text-white max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingVendor ? "Edit Vendor" : "Add Vendor"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 mt-4">
            <div>
              <label className="text-sm text-gray-300 mb-1 block">Vendor Name *</label>
              <Input value={form.name} onChange={(e) => updateField("name", e.target.value)} className="bg-white/5 border-white/10 text-white" />
            </div>

            <div>
              <label className="text-sm text-gray-300 mb-1 block">Description</label>
              <textarea
                value={form.description}
                onChange={(e) => updateField("description", e.target.value)}
                rows={3}
                className="w-full px-3 py-2 rounded-md bg-white/5 border border-white/10 text-white text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#3210FC]"
              />
            </div>

            <div>
              <label className="text-sm text-gray-300 mb-1 block">Category *</label>
              <Select value={form.category} onValueChange={(v) => updateField("category", v)}>
                <SelectTrigger className="bg-white/5 border-white/10 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat} className="capitalize">{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm text-gray-300 mb-1 block">Menu / Website URL *</label>
              <Input value={form.menu_url} onChange={(e) => updateField("menu_url", e.target.value)} className="bg-white/5 border-white/10 text-white" placeholder="https://" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm text-gray-300 mb-1 block">Contact Email</label>
                <Input value={form.contact_email} onChange={(e) => updateField("contact_email", e.target.value)} className="bg-white/5 border-white/10 text-white" />
              </div>
              <div>
                <label className="text-sm text-gray-300 mb-1 block">Contact Phone</label>
                <Input value={form.contact_phone} onChange={(e) => updateField("contact_phone", e.target.value)} className="bg-white/5 border-white/10 text-white" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm text-gray-300 mb-1 block">Logo URL</label>
                <Input value={form.logo_url} onChange={(e) => updateField("logo_url", e.target.value)} className="bg-white/5 border-white/10 text-white" />
              </div>
              <div>
                <label className="text-sm text-gray-300 mb-1 block">Banner URL</label>
                <Input value={form.banner_url} onChange={(e) => updateField("banner_url", e.target.value)} className="bg-white/5 border-white/10 text-white" />
              </div>
            </div>

            <div>
              <label className="text-sm text-gray-300 mb-1 block">Tags (comma-separated)</label>
              <Input value={form.tags} onChange={(e) => updateField("tags", e.target.value)} className="bg-white/5 border-white/10 text-white" placeholder="tag1, tag2, tag3" />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-white">Active</span>
              <button
                onClick={() => updateField("is_active", !form.is_active)}
                className={`w-10 h-6 rounded-full transition-colors ${form.is_active ? "bg-emerald-500" : "bg-gray-600"}`}
              >
                <div className={`w-4 h-4 bg-white rounded-full transition-transform mx-1 ${form.is_active ? "translate-x-4" : ""}`} />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-sm text-white">Featured</span>
              <button
                onClick={() => updateField("featured", !form.featured)}
                className={`w-10 h-6 rounded-full transition-colors ${form.featured ? "bg-amber-500" : "bg-gray-600"}`}
              >
                <div className={`w-4 h-4 bg-white rounded-full transition-transform mx-1 ${form.featured ? "translate-x-4" : ""}`} />
              </button>
            </div>

            <div className="flex gap-3 pt-4">
              <Button
                variant="outline"
                onClick={() => { setShowForm(false); setEditingVendor(null); }}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                disabled={saveMutation.isPending}
                className="flex-1 bg-gradient-to-r from-[#3210FC] to-[#727CFF]"
              >
                {saveMutation.isPending ? "Saving..." : editingVendor ? "Update" : "Create"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

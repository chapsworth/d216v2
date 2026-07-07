import React, { useState, useEffect } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckCircle2, Circle, Clock, Sparkles, Plus, Trash2, Edit3, Save, X, ChevronUp, ChevronDown } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";

const SETTING_KEY = "roadmap_data";

const DEFAULT_PHASES = [
  {
    title: "Phase 1: Core Staff Operations",
    status: "completed",
    items: [
      { name: "Calendar View & Tonight's List Selection", done: true },
      { name: "Staff View of Tonight's List (All 5 Categories)", done: true },
      { name: "Eventbrite Integration & Ticket Management", done: true },
      { name: "Staff Check-In System", done: true },
      { name: "Door Sales with Full & Discounted Tickets", done: true },
      { name: "Volunteer Management System", done: true },
      { name: "Complementary Guest Management", done: true },
      { name: "Member Management & Sync", done: true },
      { name: "Member's Guest Tracking (Annual Allowances)", done: true },
      { name: "End of Event Checklist with Assignments", done: true },
      { name: "Marquee Events Vendor Check-In", done: true },
      { name: "Humanitix Integration (Marquee Events)", done: true },
      { name: "WordPress/WooCommerce Data Sync", done: true },
      { name: "Circle.so Community Sync (v2 + v1 fallback)", done: true },
    ],
  },
  {
    title: "Phase 2: Member Experience",
    status: "completed",
    items: [
      { name: "Public Website & Event Discovery", done: true },
      { name: "Membership Plans & Tiers (4 tiers)", done: true },
      { name: "Member Profile Management", done: true },
      { name: "Event RSVP with Check-In PIN & QR Code", done: true },
      { name: "Video Library", done: true },
      { name: "Journal (Blog) with Categories", done: true },
      { name: "Community Chat", done: true },
      { name: "Shop & Cart System", done: true },
      { name: "Guest Pass Management (Annual Allowances)", done: true },
      { name: "Concierge Assessment System", done: true },
    ],
  },
  {
    title: "Phase 3: Admin & Content Management",
    status: "completed",
    items: [
      { name: "Admin Dashboard with Quick Actions", done: true },
      { name: "Event Creation & Management", done: true },
      { name: "Recurring Events Support", done: true },
      { name: "Venue Management", done: true },
      { name: "Media Library (Images, Videos, Docs)", done: true },
      { name: "Subscription Plan Management", done: true },
      { name: "Bulk Event Import from Eventbrite", done: true },
      { name: "Automated Daily Circle.so Sync (Cron)", done: true },
      { name: "Bulk Volunteer Messaging", done: true },
    ],
  },
  {
    title: "Phase 4: Payments & Integrations",
    status: "completed",
    items: [
      { name: "Authorize.net Payment Processing", done: true },
      { name: "Accept.js Client-Side Card Tokenization", done: true },
      { name: "Recurring Subscriptions via ARB", done: true },
      { name: "One-Time Shop Purchases", done: true },
      { name: "Authorize.net Webhook (subscription events)", done: true },
      { name: "Email Notifications (RSVP, Welcome, Reminders)", done: true },
      { name: "Volunteer Shift Reminders (24h Cron)", done: true },
      { name: "Event Reminders (24h Cron)", done: true },
      { name: "Webhook Signature Verification (HMAC-SHA256)", done: true },
    ],
  },
  {
    title: "Phase 5: Mobile App & UI Redesign",
    status: "completed",
    items: [
      { name: "React Native Mobile App (iOS/Android)", done: true },
      { name: "Native Tab Navigation with Vector Icons", done: true },
      { name: "QR Code Check-In Scanning", done: true },
      { name: "Kiosk Check-In Mode", done: true },
      { name: "Google Calendar Integration", done: true },
      { name: "D216 Cosmic Design System (CSS)", done: true },
      { name: "Glass Morphism UI Components", done: true },
      { name: "Full Page-by-Page UI Redesign (34 pages)", done: true },
      { name: "Emoji-to-Icon Migration (lucide-react)", done: true },
      { name: "Space Grotesk + Inter Typography", done: true },
    ],
  },
  {
    title: "Phase 6: Deployment & DevOps",
    status: "completed",
    items: [
      { name: "15 Supabase Edge Functions Deployed", done: true },
      { name: "WordPress/WooCommerce Env Vars Configured", done: true },
      { name: "Circle.so API Configured", done: true },
      { name: "Eventbrite API + Org ID Configured", done: true },
      { name: "Authorize.net Credentials Configured", done: true },
      { name: "Cron Secret + App URL Configured", done: true },
      { name: "Deploy & Env Setup Scripts Created", done: true },
      { name: "Humanitix API Key", done: false },
    ],
  },
  {
    title: "Phase 7: Remaining Configuration",
    status: "in-progress",
    items: [
      { name: "Set HUMANITIX_API_KEY in Supabase", done: false },
      { name: "Configure Eventbrite Webhook (order.placed)", done: false },
      { name: "Configure Humanitix Webhook (ticket.purchased)", done: false },
      { name: "Configure WordPress Webhook (user.created/updated)", done: false },
      { name: "Configure Authorize.net Webhook (subscription events)", done: false },
      { name: "Set Frontend VITE_AUTHNET_CLIENT_KEY", done: false },
      { name: "Set Frontend VITE_AUTHNET_API_LOGIN_ID", done: false },
      { name: "DNS Configuration (staff.district216.com)", done: false },
      { name: "WordPress Webhook Secret Sync (use same secret)", done: false },
    ],
  },
  {
    title: "Phase 8: Future Enhancements",
    status: "planned",
    items: [
      { name: "Advanced Analytics & Reporting Dashboard", done: false },
      { name: "Push Notifications (Mobile)", done: false },
      { name: "Member Referral Program", done: false },
      { name: "Event Waitlist Management", done: false },
      { name: "Automated Marketing Campaigns", done: false },
      { name: "Advanced Member Perks System", done: false },
      { name: "Virtual Event Hosting", done: false },
    ],
  },
];

const STATUS_OPTIONS = ["completed", "in-progress", "planned"];

const getStatusColor = (status) => {
  switch (status) {
    case "completed": return "bg-green-500";
    case "in-progress": return "bg-blue-500";
    case "planned": return "bg-purple-500";
    default: return "bg-gray-500";
  }
};

const getStatusIcon = (status) => {
  switch (status) {
    case "completed": return <CheckCircle2 className="w-5 h-5" />;
    case "in-progress": return <Clock className="w-5 h-5" />;
    case "planned": return <Circle className="w-5 h-5" />;
    default: return <Circle className="w-5 h-5" />;
  }
};

const getStatusLabel = (status) => {
  switch (status) {
    case "completed": return "Completed";
    case "in-progress": return "In Progress";
    case "planned": return "Planned";
    default: return "Unknown";
  }
};

export default function Roadmap() {
  const queryClient = useQueryClient();
  const [editMode, setEditMode] = useState(false);
  const [phases, setPhases] = useState(DEFAULT_PHASES);
  const [draftPhases, setDraftPhases] = useState(DEFAULT_PHASES);
  const [newItemText, setNewItemText] = useState({});

  const { user } = useAuth();

  const isAdmin = user?.role === 'admin';

  const { data: settings = [] } = useQuery({
    queryKey: ['app-settings', SETTING_KEY],
    queryFn: async () => {
      const { data } = await supabase.from('app_settings').select('*').eq('key', SETTING_KEY);
      return data || [];
    },
  });

  // Load saved roadmap when settings arrive
  useEffect(() => {
    if (settings.length > 0 && settings[0].value) {
      try {
        const saved = JSON.parse(settings[0].value);
        setPhases(saved);
        setDraftPhases(saved);
      } catch {
        // keep defaults
      }
    }
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: async (data) => {
      const json = JSON.stringify(data);
      if (settings.length > 0) {
        const { data: result, error } = await supabase.from('app_settings').update({ value: json }).eq('id', settings[0].id).select().single();
        if (error) throw error;
        return result;
      }
      const { data: result, error } = await supabase.from('app_settings').insert({ key: SETTING_KEY, value: json }).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: (_, data) => {
      setPhases(data);
      setDraftPhases(data);
      queryClient.invalidateQueries({ queryKey: ['app-settings', SETTING_KEY] });
      toast.success('Roadmap saved');
      setEditMode(false);
    },
    onError: () => toast.error('Failed to save roadmap'),
  });

  const handleSave = () => saveMutation.mutate(draftPhases);

  const handleCancel = () => {
    setDraftPhases(phases);
    setNewItemText({});
    setEditMode(false);
  };

  // ── Phase mutations ──
  const updatePhaseField = (pi, field, value) => {
    setDraftPhases(prev => prev.map((p, i) => i === pi ? { ...p, [field]: value } : p));
  };

  const deletePhase = (pi) => {
    setDraftPhases(prev => prev.filter((_, i) => i !== pi));
  };

  const addPhase = () => {
    setDraftPhases(prev => [
      ...prev,
      { title: "New Phase", status: "planned", items: [] },
    ]);
  };

  const movePhase = (pi, dir) => {
    setDraftPhases(prev => {
      const next = [...prev];
      const target = pi + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[pi], next[target]] = [next[target], next[pi]];
      return next;
    });
  };

  // ── Item mutations ──
  const toggleItemDone = (pi, ii) => {
    setDraftPhases(prev => prev.map((p, i) =>
      i !== pi ? p : {
        ...p,
        items: p.items.map((item, j) => j === ii ? { ...item, done: !item.done } : item),
      }
    ));
  };

  const updateItemName = (pi, ii, value) => {
    setDraftPhases(prev => prev.map((p, i) =>
      i !== pi ? p : {
        ...p,
        items: p.items.map((item, j) => j === ii ? { ...item, name: value } : item),
      }
    ));
  };

  const deleteItem = (pi, ii) => {
    setDraftPhases(prev => prev.map((p, i) =>
      i !== pi ? p : { ...p, items: p.items.filter((_, j) => j !== ii) }
    ));
  };

  const addItem = (pi) => {
    const text = (newItemText[pi] || '').trim();
    if (!text) return;
    setDraftPhases(prev => prev.map((p, i) =>
      i !== pi ? p : { ...p, items: [...p.items, { name: text, done: false }] }
    ));
    setNewItemText(prev => ({ ...prev, [pi]: '' }));
  };

  const displayPhases = editMode ? draftPhases : phases;

  return (
    <div className="min-h-screen pt-6 pb-20">
      <div className="max-w-5xl mx-auto px-4">
        {/* Header */}
        <div className="text-center mb-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="flex items-center justify-center gap-3 mb-4">
              <Sparkles className="w-8 h-8 text-[#3210FC]" />
              <h1 className="text-4xl font-bold text-white d216-heading">Product Roadmap</h1>
            </div>
            <p className="text-[#727CFF] text-lg">
              Track our progress and upcoming features for District 216 Staff &amp; Member Platform
            </p>
          </motion.div>
        </div>

        {/* Admin toolbar */}
        {isAdmin && (
          <div className="flex items-center justify-end gap-2 mb-6">
            {editMode ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCancel}
                  className="border-white/10 text-white/60 hover:text-white hover:bg-white/10"
                >
                  <X className="w-4 h-4 mr-1" />
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleSave}
                  disabled={saveMutation.isPending}
                  className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
                >
                  <Save className="w-4 h-4 mr-1" />
                  {saveMutation.isPending ? 'Saving…' : 'Save Roadmap'}
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                onClick={() => { setDraftPhases(phases); setEditMode(true); }}
                className="bg-white/10 hover:bg-white/20 text-white border border-white/10"
              >
                <Edit3 className="w-4 h-4 mr-1" />
                Edit Roadmap
              </Button>
            )}
          </div>
        )}

        {/* Legend */}
        <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-4 mb-8">
          <div className="flex flex-wrap gap-4 justify-center">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-green-500" />
              <span className="text-white text-sm">Completed</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-500" />
              <span className="text-white text-sm">In Progress</span>
            </div>
            <div className="flex items-center gap-2">
              <Circle className="w-5 h-5 text-purple-500" />
              <span className="text-white text-sm">Planned</span>
            </div>
          </div>
        </Card>

        {/* Phases */}
        <div className="space-y-6">
          {displayPhases.map((phase, pi) => (
            <motion.div
              key={pi}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: pi * 0.05 }}
            >
              <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-6">
                {/* Phase header */}
                <div className="flex items-start gap-4 mb-4">
                  <div className={`p-2 rounded-lg ${getStatusColor(phase.status)} flex-shrink-0`}>
                    {getStatusIcon(phase.status)}
                  </div>
                  <div className="flex-1 min-w-0">
                    {editMode ? (
                      <div className="flex flex-col gap-2 mb-2">
                        <Input
                          value={phase.title}
                          onChange={(e) => updatePhaseField(pi, 'title', e.target.value)}
                          className="text-lg font-bold bg-white/[0.06] border-white/10 text-white h-10"
                        />
                        <div className="flex items-center gap-2">
                          <select
                            value={phase.status}
                            onChange={(e) => updatePhaseField(pi, 'status', e.target.value)}
                            className="bg-white/[0.06] border border-white/10 text-white text-sm rounded-lg px-3 py-1.5 outline-none"
                          >
                            {STATUS_OPTIONS.map(s => (
                              <option key={s} value={s} className="bg-[#0f0a2e]">{getStatusLabel(s)}</option>
                            ))}
                          </select>
                          <span className="text-[#727CFF] text-xs">
                            {phase.items.filter(i => i.done).length} / {phase.items.length} done
                          </span>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-3 mb-1 flex-wrap">
                          <h2 className="text-xl font-bold text-white d216-heading">{phase.title}</h2>
                          <Badge className={`${getStatusColor(phase.status)} text-white text-xs`}>
                            {getStatusLabel(phase.status)}
                          </Badge>
                        </div>
                        <p className="text-sm text-[#727CFF]">
                          {phase.items.filter(i => i.done).length} of {phase.items.length} completed
                        </p>
                      </>
                    )}
                  </div>

                  {/* Phase controls */}
                  {editMode && (
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={() => movePhase(pi, -1)}
                        disabled={pi === 0}
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-white/30 hover:text-white hover:bg-white/10 disabled:opacity-20 transition-all"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => movePhase(pi, 1)}
                        disabled={pi === draftPhases.length - 1}
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-white/30 hover:text-white hover:bg-white/10 disabled:opacity-20 transition-all"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`Delete "${phase.title}"?`)) deletePhase(pi);
                        }}
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-white/20 hover:text-red-400 hover:bg-red-500/10 transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Items */}
                <div className="space-y-2">
                  {phase.items.map((item, ii) => (
                    <div
                      key={ii}
                      className="flex items-center gap-3 p-3 rounded-lg bg-[#0f0a2e]/50 hover:bg-[#0f0a2e]/70 transition-colors"
                    >
                      <button
                        onClick={() => editMode && toggleItemDone(pi, ii)}
                        className={editMode ? 'cursor-pointer flex-shrink-0' : 'cursor-default flex-shrink-0'}
                      >
                        {item.done ? (
                          <CheckCircle2 className="w-5 h-5 text-green-500" />
                        ) : (
                          <Circle className="w-5 h-5 text-[#727CFF]" />
                        )}
                      </button>

                      {editMode ? (
                        <Input
                          value={item.name}
                          onChange={(e) => updateItemName(pi, ii, e.target.value)}
                          className="flex-1 h-8 bg-white/[0.04] border-white/[0.06] text-white text-sm py-0"
                        />
                      ) : (
                        <span className={`text-sm flex-1 ${item.done ? 'text-white' : 'text-[#727CFF]'}`}>
                          {item.name}
                        </span>
                      )}

                      {editMode && (
                        <button
                          onClick={() => deleteItem(pi, ii)}
                          className="w-6 h-6 flex items-center justify-center rounded text-white/20 hover:text-red-400 hover:bg-red-500/10 transition-all flex-shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}

                  {/* Add item row */}
                  {editMode && (
                    <div className="flex items-center gap-2 mt-3 pt-3 border-t border-white/[0.06]">
                      <Input
                        placeholder="Add new item…"
                        value={newItemText[pi] || ''}
                        onChange={(e) => setNewItemText(prev => ({ ...prev, [pi]: e.target.value }))}
                        onKeyDown={(e) => e.key === 'Enter' && addItem(pi)}
                        className="flex-1 h-8 bg-white/[0.04] border-white/[0.06] text-white text-sm placeholder:text-white/20"
                      />
                      <Button
                        size="sm"
                        onClick={() => addItem(pi)}
                        disabled={!(newItemText[pi] || '').trim()}
                        className="h-8 px-3 bg-[#3210FC]/70 hover:bg-[#3210FC] text-white text-xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Add Phase button */}
        {editMode && (
          <button
            onClick={addPhase}
            className="w-full mt-6 p-4 rounded-xl border border-dashed border-white/10 text-white/40 hover:text-white hover:border-[#3210FC]/50 hover:bg-[#3210FC]/5 transition-all flex items-center justify-center gap-2 text-sm"
          >
            <Plus className="w-4 h-4" />
            Add Phase
          </button>
        )}

        {/* Footer */}
        <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-6 mt-8 text-center">
          <p className="text-[#727CFF]">
            Last Updated: March 2026 &bull; Have feedback? Contact the District 216 team
          </p>
        </Card>
      </div>
    </div>
  );
}
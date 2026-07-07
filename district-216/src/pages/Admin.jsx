import React from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { useAuth } from "@/lib/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Image, Calendar, BookOpen, Users, Video, MessageCircle, Shield, Crown, QrCode, Map,
  ClipboardList, Store, MapPin, UserCheck, ShoppingBag, ListChecks, Settings, Ticket,
  Search, BarChart3, Plug
} from "lucide-react";
import { motion } from "framer-motion";

export default function Admin() {
  const { user } = useAuth();

  if (user?.role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="d216-glass rounded-2xl p-8 text-center">
          <Shield className="w-16 h-16 text-[#727CFF] mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">Access Denied</h1>
          <p className="text-[#727CFF] mb-6">You need admin privileges to access this page.</p>
          <Link to={createPageUrl("StaffDashboard")}>
            <Button className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white">
              Go Home
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  // Sections grouped by purpose. Each card preserves its existing route so no
  // bookmarks break; only the visual grouping changes.
  const adminGroups = [
    {
      heading: "Tonight",
      blurb: "Live operations for the active event",
      cards: [
        { title: "Console (recommended)", description: "One-tap hub for tonight's tools", icon: Shield, url: createPageUrl("Console"), color: "from-[#3210FC] to-[#727CFF]" },
        { title: "Staff Dashboard", description: "Operational hub for events & staff", icon: ClipboardList, url: createPageUrl("StaffDashboard"), color: "from-[#3210FC] to-[#727CFF]" },
        { title: "Tonight's List", description: "Manage tonight's event roster", icon: ListChecks, url: createPageUrl("StaffTonightList"), color: "from-violet-600 to-purple-600" },
        { title: "QR Scanner", description: "Scan guest QR codes for check-in", icon: QrCode, url: createPageUrl("EventScanner"), color: "from-green-600 to-emerald-600" },
        { title: "Check-In Station", description: "Guest check-in by name or PIN", icon: UserCheck, url: createPageUrl("StaffCheckIn"), color: "from-teal-600 to-green-600" },
        { title: "Check-In Dashboard", description: "Monitor event attendance live", icon: Users, url: createPageUrl("EventCheckInAdmin"), color: "from-cyan-600 to-blue-600" },
        { title: "Door Sales", description: "Process walk-in ticket sales", icon: Ticket, url: createPageUrl("StaffDoorSales"), color: "from-amber-600 to-yellow-600" },
        { title: "Event Checklist", description: "Task management for events", icon: ClipboardList, url: createPageUrl("StaffChecklist"), color: "from-rose-600 to-pink-600" },
      ],
    },
    {
      heading: "Events",
      blurb: "Plan, schedule, and publish events",
      cards: [
        { title: "Event Management", description: "Create and manage all events", icon: Calendar, url: createPageUrl("StaffEvents"), color: "from-blue-600 to-cyan-600" },
        { title: "Events (Public View)", description: "Public event listings", icon: Calendar, url: createPageUrl("Events"), color: "from-blue-600 to-cyan-600" },
        { title: "Venue Management", description: "Manage event venues", icon: MapPin, url: createPageUrl("StaffVenues"), color: "from-indigo-600 to-violet-600" },
      ],
    },
    {
      heading: "People",
      blurb: "Members, volunteers, vendors",
      cards: [
        { title: "Member Management", description: "View and manage all members", icon: Users, url: createPageUrl("StaffPeople"), color: "from-green-600 to-emerald-600" },
        { title: "Quick Member Lookup", description: "Find a member fast by email", icon: Search, url: createPageUrl("MemberLookup"), color: "from-teal-600 to-cyan-600" },
        { title: "Volunteer Hub", description: "Tonight's volunteers + roles & shifts", icon: UserCheck, url: createPageUrl("StaffVolunteers"), color: "from-emerald-600 to-teal-600" },
        { title: "Vendor Check-Ins", description: "Manage vendor attendance at events", icon: Store, url: createPageUrl("StaffVendors"), color: "from-orange-600 to-amber-600" },
        { title: "Vendor Management", description: "Add, edit, and manage all vendors", icon: Store, url: createPageUrl("VendorManagement"), color: "from-orange-500 to-red-500" },
      ],
    },
    {
      heading: "Content",
      blurb: "Articles, media, shop, community",
      cards: [
        { title: "Media Library", description: "Manage images, videos, documents", icon: Image, url: createPageUrl("MediaLibrary"), color: "from-purple-600 to-pink-600" },
        { title: "Articles", description: "Manage journal articles", icon: BookOpen, url: createPageUrl("Journal"), color: "from-indigo-600 to-purple-600" },
        { title: "Videos", description: "Manage video library", icon: Video, url: createPageUrl("Videos"), color: "from-pink-600 to-rose-600" },
        { title: "Shop", description: "Manage shop products", icon: ShoppingBag, url: createPageUrl("Shop"), color: "from-green-500 to-emerald-500" },
        { title: "Marketplace", description: "Vendor marketplace listings", icon: Store, url: createPageUrl("Marketplace"), color: "from-orange-500 to-red-500" },
        { title: "Chat Moderation", description: "Monitor community chat", icon: MessageCircle, url: createPageUrl("Community"), color: "from-orange-600 to-amber-600" },
      ],
    },
    {
      heading: "Settings & Integrations",
      blurb: "Subscriptions, integrations, analytics",
      cards: [
        { title: "Subscription Plans", description: "Manage membership tiers & pricing", icon: Crown, url: createPageUrl("AdminPlans"), color: "from-yellow-600 to-orange-600" },
        { title: "Subscriptions", description: "Manage active subscriptions", icon: Crown, url: createPageUrl("AdminSubscriptions"), color: "from-purple-600 to-pink-600" },
        // Sync runs automatically (cron-tickets every 30m, cron-circle every 6h, webhooks on demand).
        // Manual "Sync Settings" card removed; live status is in Integration Dashboard / Analytics.
        { title: "Integration Dashboard", description: "Live status of all integrations", icon: Plug, url: createPageUrl("IntegrationDashboard"), color: "from-slate-600 to-blue-600" },
        { title: "Analytics", description: "Member activity dashboards", icon: BarChart3, url: createPageUrl("Analytics"), color: "from-cyan-600 to-blue-600" },
        { title: "Roadmap", description: "View product roadmap", icon: Map, url: createPageUrl("Roadmap"), color: "from-teal-600 to-cyan-600" },
      ],
    },
  ];

  return (
    <div className="py-12 px-4 lg:px-8 d216-page-bottom">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="w-16 h-16 rounded-2xl bg-[#3210FC]/15 flex items-center justify-center mx-auto mb-5">
              <Shield className="w-8 h-8 text-[#727CFF]" />
            </div>
            <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">DISTRICT 216</p>
            <h1 className="d216-heading text-4xl font-bold text-white mb-4">
              Admin Dashboard
            </h1>
            <p className="text-white/40 text-[15px]">
              Manage your District 216 community
            </p>
          </motion.div>
        </div>

        {/* Admin Sections Grid */}
        <div className="space-y-10">
          {adminGroups.map((group) => (
            <section key={group.heading}>
              <div className="mb-4 flex items-baseline justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-white">{group.heading}</h2>
                  <p className="text-white/40 text-sm">{group.blurb}</p>
                </div>
                <span className="text-white/30 text-xs">{group.cards.length} tools</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                {group.cards.map((section, index) => (
                  <motion.div
                    key={section.title}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.04 }}
                  >
                    <Link to={section.url}>
                      <Card className="border-white/[0.08] d216-glass p-6 hover:scale-105 transition-transform h-full">
                        <div className={`w-12 h-12 rounded-xl bg-gradient-to-r ${section.color} flex items-center justify-center mb-4`}>
                          <section.icon className="w-6 h-6 text-white" />
                        </div>
                        <h3 className="text-lg font-bold text-white mb-2">{section.title}</h3>
                        <p className="text-[#727CFF] text-sm">{section.description}</p>
                      </Card>
                    </Link>
                  </motion.div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { useAuth } from "@/lib/AuthContext";
import { hasRole } from "@/lib/roles";
import { useTonightEvent } from "@/hooks/useTonightEvent";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ClipboardList, ListChecks, QrCode, UserCheck, Users, Ticket,
  Calendar, MapPin, ArrowLeft, Shield, Activity,
} from "lucide-react";
import { motion } from "framer-motion";
import { format } from "date-fns";

/**
 * Console — single landing page that consolidates all five "tonight"-scoped
 * staff tools. We deliberately do NOT swallow the existing pages: each tile
 * deep-links to the canonical page (so existing bookmarks, dashboards, and
 * Admin links keep working). Staff get one bookmark instead of five.
 */
export default function Console() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: tonight, isLoading } = useTonightEvent();

  React.useEffect(() => {
    if (user && !hasRole(user, "volunteer")) {
      navigate(createPageUrl("StaffDashboard"));
    }
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  const tools = [
    {
      title: "Roster",
      blurb: "Volunteers, comps, RSVPs for tonight",
      icon: ListChecks,
      url: createPageUrl("StaffTonightList"),
      color: "from-violet-600 to-purple-600",
    },
    {
      title: "Check-In Station",
      blurb: "Search by name or PIN",
      icon: UserCheck,
      url: createPageUrl("StaffCheckIn"),
      color: "from-teal-600 to-green-600",
    },
    {
      title: "QR Scanner",
      blurb: "Scan guest QR codes",
      icon: QrCode,
      url: createPageUrl("EventScanner"),
      color: "from-green-600 to-emerald-600",
    },
    {
      title: "Live Dashboard",
      blurb: "Real-time attendance + CSV export",
      icon: Activity,
      url: tonight?.id
        ? createPageUrl(`EventCheckInAdmin?eventId=${tonight.id}`)
        : createPageUrl("EventCheckInAdmin"),
      color: "from-cyan-600 to-blue-600",
    },
    {
      title: "Door Sales",
      blurb: "Walk-in tickets + QR generation",
      icon: Ticket,
      url: createPageUrl("StaffDoorSales"),
      color: "from-amber-600 to-yellow-600",
    },
    {
      title: "Event Checklist",
      blurb: "Tonight's task list",
      icon: ClipboardList,
      url: createPageUrl("StaffChecklist"),
      color: "from-rose-600 to-pink-600",
    },
  ];

  return (
    <div className="py-10 px-4 lg:px-8 d216-page-bottom">
      <div className="max-w-6xl mx-auto">
        <Button
          variant="ghost"
          onClick={() => navigate(createPageUrl("StaffDashboard"))}
          className="text-[#727CFF] hover:text-white mb-4"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Dashboard
        </Button>

        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <div className="w-14 h-14 rounded-2xl bg-[#3210FC]/15 flex items-center justify-center">
            <Shield className="w-7 h-7 text-[#727CFF]" />
          </div>
          <div>
            <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-1">
              STAFF PORTAL
            </p>
            <h1 className="d216-heading text-3xl font-bold text-white">Console</h1>
            <p className="text-white/40 text-[15px]">
              Everything you need for tonight, one tap away.
            </p>
          </div>
        </div>

        {/* Tonight banner */}
        <Card className="d216-glass border-white/[0.08] p-5 mb-6">
          {isLoading ? (
            <p className="text-white/50 text-sm">Loading tonight's event…</p>
          ) : tonight ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#3210FC]/30 to-transparent flex items-center justify-center">
                  <Calendar className="w-6 h-6 text-[#727CFF]" />
                </div>
                <div>
                  <p className="text-[#727CFF]/60 text-xs uppercase tracking-wider mb-1">Tonight</p>
                  <h2 className="text-xl font-bold text-white leading-tight">{tonight.title}</h2>
                  <div className="flex flex-wrap items-center gap-3 text-white/50 text-xs mt-1">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {format(new Date(tonight.date), "EEE MMM d · h:mm a")}
                    </span>
                    {tonight.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {tonight.location}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to={createPageUrl(`EventDetail?id=${tonight.id}`)}>
                  <Button variant="outline" size="sm" className="border-white/[0.08] text-[#727CFF]">
                    Event detail
                  </Button>
                </Link>
                <Link to={createPageUrl(`EventQRCodes?id=${tonight.id}`)}>
                  <Button variant="outline" size="sm" className="border-white/[0.08] text-[#727CFF]">
                    <QrCode className="w-3.5 h-3.5 mr-1.5" />
                    Ticket QR codes
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Calendar className="w-5 h-5 text-white/40" />
              <div>
                <p className="text-white text-sm font-medium">No event scheduled for today.</p>
                <Link to={createPageUrl("StaffEvents")} className="text-[#727CFF] text-xs hover:underline">
                  Create or schedule an event →
                </Link>
              </div>
            </div>
          )}
        </Card>

        {/* Tool grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {tools.map((tool, i) => (
            <motion.div
              key={tool.title}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
            >
              <Link to={tool.url}>
                <Card className="d216-glass border-white/[0.08] p-5 hover:scale-[1.02] transition-transform h-full">
                  <div className={`w-11 h-11 rounded-xl bg-gradient-to-r ${tool.color} flex items-center justify-center mb-3`}>
                    <tool.icon className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="text-base font-bold text-white mb-1">{tool.title}</h3>
                  <p className="text-[#727CFF] text-xs">{tool.blurb}</p>
                </Card>
              </Link>
            </motion.div>
          ))}
        </div>

        {/* Manager-only quick links */}
        {hasRole(user, "manager") && (
          <div className="mt-8">
            <h3 className="text-white/40 text-xs uppercase tracking-wider mb-3">Manager tools</h3>
            <div className="flex flex-wrap gap-2">
              <Link to={createPageUrl("StaffPeople")}>
                <Badge className="bg-white/[0.05] hover:bg-white/[0.1] text-white border border-white/[0.08] cursor-pointer px-3 py-1.5">
                  <Users className="w-3 h-3 mr-1.5" />
                  Members
                </Badge>
              </Link>
              <Link to={createPageUrl("StaffVolunteers")}>
                <Badge className="bg-white/[0.05] hover:bg-white/[0.1] text-white border border-white/[0.08] cursor-pointer px-3 py-1.5">
                  <UserCheck className="w-3 h-3 mr-1.5" />
                  Volunteer Hub
                </Badge>
              </Link>
              <Link to={createPageUrl("StaffEvents")}>
                <Badge className="bg-white/[0.05] hover:bg-white/[0.1] text-white border border-white/[0.08] cursor-pointer px-3 py-1.5">
                  <Calendar className="w-3 h-3 mr-1.5" />
                  Event Management
                </Badge>
              </Link>
              <Link to={createPageUrl("StaffSync")}>
                <Badge className="bg-white/[0.05] hover:bg-white/[0.1] text-white border border-white/[0.08] cursor-pointer px-3 py-1.5">
                  Sync Settings
                </Badge>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

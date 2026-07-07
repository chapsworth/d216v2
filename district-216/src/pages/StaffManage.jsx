import React from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Users, Briefcase, MapPin, ClipboardList, Settings, Calendar, CheckCircle, ArrowRight } from "lucide-react";
import { hasRole } from "@/lib/roles";
import { useAuth } from "@/lib/AuthContext";
import { createPageUrl } from "@/utils";

const sections = [
  { key: "members", label: "Members", icon: Users, page: "StaffPeople", description: "View and manage all members" },
  { key: "volunteers", label: "Volunteers", icon: Users, page: "StaffVolunteers", description: "Tonight's volunteers and comps" },
  { key: "vendors", label: "Vendors", icon: Briefcase, page: "StaffVendors", description: "Vendor check-ins for Marquee events" },
  { key: "venues", label: "Venues", icon: MapPin, page: "StaffVenues", description: "Manage event venues" },
  { key: "roles", label: "Volunteer Roles", icon: ClipboardList, page: "StaffVolunteerManagement", description: "Manage roles and shift assignments", requireManager: true },
];

export default function StaffManage() {
  const navigate = useNavigate();
  
  const { user } = useAuth();

  const isManager = hasRole(user, 'manager') || hasRole(user, 'admin');
  const isAdmin = hasRole(user, 'admin');

  return (
    <div className="d216-page">
      <div className="d216-main">
        <div className="d216-content-narrow">
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-white mb-2">Manage</h1>
            <p className="text-gray-400">Members, volunteers, vendors, venues, and roles</p>
          </div>

          {/* Admin Quick Shortcuts */}
          {isManager && (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mb-6">
              <Card
                className="bg-gradient-to-br from-[#3210FC]/15 to-transparent border-white/[0.08] p-3 cursor-pointer hover:border-[#3210FC] transition-all text-center"
                onClick={() => navigate(createPageUrl("StaffCheckIn"))}
              >
                <CheckCircle className="w-5 h-5 text-[#727CFF] mx-auto mb-1" />
                <p className="text-white text-xs font-medium">Check-In</p>
              </Card>
              <Card
                className="bg-gradient-to-br from-[#3210FC]/15 to-transparent border-white/[0.08] p-3 cursor-pointer hover:border-[#3210FC] transition-all text-center"
                onClick={() => navigate(createPageUrl("StaffTonightList"))}
              >
                <Calendar className="w-5 h-5 text-[#727CFF] mx-auto mb-1" />
                <p className="text-white text-xs font-medium">Tonight</p>
              </Card>
              <Card
                className="bg-gradient-to-br from-[#3210FC]/15 to-transparent border-white/[0.08] p-3 cursor-pointer hover:border-[#3210FC] transition-all text-center"
                onClick={() => navigate(createPageUrl("StaffEvents"))}
              >
                <ClipboardList className="w-5 h-5 text-[#727CFF] mx-auto mb-1" />
                <p className="text-white text-xs font-medium">Events</p>
              </Card>
              {isAdmin && (
                <Card
                  className="bg-gradient-to-br from-purple-900/20 to-transparent border-purple-500/30 p-3 cursor-pointer hover:border-purple-400 transition-all text-center"
                  onClick={() => navigate(createPageUrl("StaffAdmin"))}
                >
                  <Settings className="w-5 h-5 text-purple-400 mx-auto mb-1" />
                  <p className="text-white text-xs font-medium">Admin</p>
                </Card>
              )}
            </div>
          )}

          <div className="space-y-2">
            {sections
              .filter(s => !s.requireManager || isManager)
              .map(({ key, label, icon: Icon, page, description }) => (
              <Card
                key={key}
                className="bg-gray-900/60 border-white/[0.08] p-4 cursor-pointer hover:border-[#3210FC] transition-all flex items-center gap-4"
                onClick={() => navigate(createPageUrl(page))}
              >
                <div className="w-10 h-10 rounded-lg bg-[#3210FC]/15 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-5 h-5 text-[#727CFF]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-medium">{label}</p>
                  <p className="text-gray-400 text-sm">{description}</p>
                </div>
                <ArrowRight className="w-5 h-5 text-gray-500" />
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

import React from "react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { supabase } from "@/api/supabaseClient";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { 
  Home, Calendar, PlayCircle, MessageCircle, User, BookOpen,
  ShoppingCart, Store, Sparkles, Users, Video, QrCode,
  Image, Crown, Plus, Settings, BarChart, Shield, FileText,
  X, LogOut, UserCircle, PlusCircle, ShoppingBag, Map,
  ListChecks, ClipboardList, UserCheck, Ticket
} from "lucide-react";
import { isAdmin as checkIsAdmin, isManager as checkIsManager, isVolunteer as checkIsVolunteer, getRoleLabel } from "@/lib/roles";

export default function QuickAccessMenu({ isOpen, onClose, user }) {
  const userIsAdmin = checkIsAdmin(user);
  const userIsManager = checkIsManager(user);
  const userIsVolunteer = checkIsVolunteer(user);

  const handleLogout = () => {
    supabase.auth.signOut();
  };

  const adminShortcuts = [
    { title: "Dashboard", icon: BarChart, url: createPageUrl("Admin"), color: "from-purple-600 to-indigo-600" },
    { title: "Staff", icon: Shield, url: createPageUrl("StaffDashboard"), color: "from-red-600 to-pink-600" },
    { title: "Events", icon: Calendar, url: createPageUrl("StaffEvents"), color: "from-blue-600 to-cyan-600" },
    { title: "Check-In", icon: QrCode, url: createPageUrl("StaffCheckIn"), color: "from-green-600 to-emerald-600" },
    { title: "Tonight", icon: ListChecks, url: createPageUrl("StaffTonightList"), color: "from-violet-600 to-purple-600" },
    { title: "Checklist", icon: ClipboardList, url: createPageUrl("StaffChecklist"), color: "from-rose-600 to-pink-600" },
    { title: "Community", icon: MessageCircle, url: createPageUrl("Community"), color: "from-cyan-600 to-teal-600" },
    { title: "Manage", icon: Users, url: createPageUrl("StaffManage"), color: "from-indigo-600 to-blue-600" },
    { title: "Settings", icon: Settings, url: createPageUrl("StaffAdmin"), color: "from-gray-600 to-slate-600" },
    { title: "Roadmap", icon: Map, url: createPageUrl("Roadmap"), color: "from-teal-600 to-cyan-600" },
  ];

  const managerShortcuts = [
    { title: "Staff", icon: Shield, url: createPageUrl("StaffDashboard"), color: "from-red-600 to-pink-600" },
    { title: "Events", icon: Calendar, url: createPageUrl("StaffEvents"), color: "from-blue-600 to-cyan-600" },
    { title: "Check-In", icon: QrCode, url: createPageUrl("StaffCheckIn"), color: "from-green-600 to-emerald-600" },
    { title: "Tonight", icon: ListChecks, url: createPageUrl("StaffTonightList"), color: "from-violet-600 to-purple-600" },
    { title: "Checklist", icon: ClipboardList, url: createPageUrl("StaffChecklist"), color: "from-rose-600 to-pink-600" },
    { title: "Community", icon: MessageCircle, url: createPageUrl("Community"), color: "from-cyan-600 to-teal-600" },
    { title: "Manage", icon: Users, url: createPageUrl("StaffManage"), color: "from-orange-600 to-amber-600" },
    { title: "Door Sales", icon: Ticket, url: createPageUrl("StaffDoorSales"), color: "from-amber-600 to-yellow-600" },
    { title: "Profile", icon: User, url: createPageUrl("Profile"), color: "from-slate-600 to-gray-600" },
  ];

  const volunteerShortcuts = [
    { title: "Tonight", icon: ListChecks, url: createPageUrl("StaffTonightList"), color: "from-violet-600 to-purple-600" },
    { title: "Check-In", icon: QrCode, url: createPageUrl("StaffCheckIn"), color: "from-green-600 to-emerald-600" },
    { title: "Checklist", icon: ClipboardList, url: createPageUrl("StaffChecklist"), color: "from-rose-600 to-pink-600" },
    { title: "My Shifts", icon: UserCheck, url: createPageUrl("StaffVolunteers"), color: "from-sky-600 to-blue-600" },
    { title: "Profile", icon: User, url: createPageUrl("Profile"), color: "from-slate-600 to-gray-600" },
  ];

  const memberShortcuts = [
    { title: "Events", icon: Calendar, url: createPageUrl("Events"), color: "from-blue-600 to-cyan-600" },
    { title: "Memberships", icon: Crown, url: createPageUrl("Memberships"), color: "from-orange-600 to-red-600" },
    { title: "Profile", icon: User, url: createPageUrl("Profile"), color: "from-slate-600 to-gray-600" },
  ];

  const quickCreateOptions = userIsAdmin ? [
    { title: "New Event", icon: Calendar, action: () => { onClose(); setTimeout(() => window.location.href = createPageUrl("StaffEvents"), 100); } },
    { title: "Upload Media", icon: Image, action: () => { onClose(); setTimeout(() => window.location.href = createPageUrl("MediaLibrary"), 100); } },
  ] : [];

  const shortcuts = userIsAdmin ? adminShortcuts : userIsManager ? managerShortcuts : userIsVolunteer ? volunteerShortcuts : memberShortcuts;

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] bg-[#1a0f3d] flex flex-col"
      >
        {/* Header */}
        <div className="flex-shrink-0 p-6 border-b border-white/[0.08]">
          <div className="flex justify-between items-center max-w-7xl mx-auto">
            <div>
              <h2 className="text-2xl font-bold text-white mb-1">Quick Access</h2>
              <p className="text-[#727CFF] text-sm">
                {userIsAdmin ? 'Admin shortcuts' : userIsManager ? 'Staff shortcuts' : userIsVolunteer ? 'Volunteer shortcuts' : 'Navigate to your favorite sections'}
              </p>
            </div>
            <Button
              size="icon"
              variant="ghost"
              onClick={onClose}
              className="text-white hover:bg-white/10 h-12 w-12"
            >
              <X className="w-6 h-6" />
            </Button>
          </div>
        </div>

        {/* Main Content - Scrollable */}
        <div className="flex-1 overflow-y-auto px-6 py-8">
          <div className="max-w-7xl mx-auto">
            {/* Grid */}
            <div className="grid grid-cols-4 gap-6 mb-12">
              {shortcuts.map((shortcut, index) => {
                const Icon = shortcut.icon;
                return (
                  <motion.div
                    key={shortcut.title}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: index * 0.03 }}
                  >
                    <Link
                      to={shortcut.url}
                      onClick={onClose}
                      className="block group"
                    >
                      <div className="flex flex-col items-center gap-3 p-4 rounded-2xl hover:bg-white/5 transition-all">
                        <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${shortcut.color} flex items-center justify-center group-hover:scale-110 transition-transform shadow-xl`}>
                          <Icon className="w-8 h-8 text-white" />
                        </div>
                        <span className="text-sm text-white text-center font-medium">
                          {shortcut.title}
                        </span>
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </div>

            {/* Quick Create Section (Admin Only) */}
            {userIsAdmin && quickCreateOptions.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="mb-8"
              >
                <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                  <PlusCircle className="w-5 h-5 text-[#3210FC]" />
                  Quick Create
                </h3>
                <div className="grid grid-cols-4 gap-4">
                  {quickCreateOptions.map((option, index) => {
                    const Icon = option.icon;
                    return (
                      <button
                        key={option.title}
                        onClick={option.action}
                        className="flex flex-col items-center gap-2 p-4 rounded-xl bg-white/[0.05] hover:bg-[#3210FC]/30 border border-white/[0.08] transition-all group"
                      >
                        <div className="w-12 h-12 rounded-xl bg-[#3210FC] flex items-center justify-center group-hover:scale-110 transition-transform">
                          <Icon className="w-6 h-6 text-white" />
                        </div>
                        <span className="text-xs text-white text-center font-medium">
                          {option.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </div>
        </div>

        {/* Footer - Profile & Logout */}
        <div className="flex-shrink-0 border-t border-white/[0.08] bg-[#1a0f3d]/80 backdrop-blur-lg">
          <div className="max-w-7xl mx-auto p-6">
            <div className="flex items-center justify-between">
              {/* User Info */}
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#3210FC] to-[#727CFF] flex items-center justify-center">
                  <span className="text-white text-xl font-bold">
                    {user?.full_name?.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div>
                  <div className="text-white font-semibold">{user?.full_name}</div>
                  <div className="text-[#727CFF] text-sm">{user?.email}</div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-3">
                <Link to={createPageUrl("Profile")} onClick={onClose}>
                  <Button
                    variant="outline"
                    className="border-white/[0.08] text-[#727CFF] hover:bg-white/[0.04]"
                  >
                    <UserCircle className="w-4 h-4 mr-2" />
                    Profile
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  onClick={handleLogout}
                  className="border-red-500/50 text-red-400 hover:bg-red-500/10"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Logout
                </Button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
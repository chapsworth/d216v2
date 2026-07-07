import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Calendar, User, Menu, X, Grid3x3, Sparkles, ChevronRight, Bell, LayoutDashboard, Users, Settings, ListChecks, ClipboardList, Store, Map, Image as ImageIcon, QrCode, DollarSign, Crown, Ticket, UserCheck, MapPin, MessageSquare, CheckSquare, Plug, BarChart3, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/lib/AuthContext";
import { useAutoSync } from "@/hooks/useAutoSync";
import QuickAccessMenu from "./components/shared/QuickAccessMenu";
import NotificationBell from "./components/shared/NotificationBell";
import AdminQuickCreate from "./components/shared/AdminQuickCreate";
import SearchCommand from "./components/shared/SearchCommand";
import { isAdmin as checkIsAdmin, isManager as checkIsManager, isVolunteer as checkIsVolunteer } from "@/lib/roles";

const navigationItems = [
  { title: "Admin", url: createPageUrl("StaffDashboard"), icon: LayoutDashboard },
  { title: "Events", url: createPageUrl("StaffEvents"), icon: Calendar },
  { title: "People", url: createPageUrl("StaffPeople"), icon: Users },
  { title: "Profile", url: createPageUrl("Profile"), icon: User },
];

const sidebarMainItems = [
  { title: "Dashboard", url: createPageUrl("StaffDashboard"), icon: LayoutDashboard },
  { title: "Events", url: createPageUrl("StaffEvents"), icon: Calendar },
  { title: "Tonight's List", url: createPageUrl("StaffTonightList"), icon: ListChecks },
  { title: "Check-In", url: createPageUrl("StaffCheckIn"), icon: QrCode },
  { title: "Sign-Ins", url: createPageUrl("SignIns"), icon: CheckCircle2 },
  { title: "Door Sales", url: createPageUrl("StaffDoorSales"), icon: Ticket },
  { title: "Tasks", url: createPageUrl("StaffTasks"), icon: ClipboardList },
  { title: "Checklist", url: createPageUrl("StaffChecklist"), icon: CheckSquare },
  { title: "Analytics", url: createPageUrl("Analytics"), icon: BarChart3 },
  { title: "Messages", url: createPageUrl("StaffMessages"), icon: MessageSquare },
];

const sidebarManageItems = [
  { title: "Manage", url: createPageUrl("StaffManage"), icon: Users },
  { title: "Members", url: createPageUrl("StaffPeople"), icon: UserCheck },
  { title: "Circle Hub", url: createPageUrl("CircleHub"), icon: MessageSquare },
  { title: "Integrations", url: createPageUrl("IntegrationDashboard"), icon: Plug },
];

const menuItems = [
  { title: "Dashboard", url: createPageUrl("StaffDashboard") },
  { title: "Events", url: createPageUrl("StaffEvents") },
  { title: "Tonight's List", url: createPageUrl("StaffTonightList") },
  { title: "Check-In", url: createPageUrl("StaffCheckIn") },
  { title: "Sign-Ins", url: createPageUrl("SignIns") },
  { title: "Door Sales", url: createPageUrl("StaffDoorSales") },
  { title: "Tasks", url: createPageUrl("StaffTasks") },
  { title: "Checklist", url: createPageUrl("StaffChecklist") },
  { title: "Analytics", url: createPageUrl("Analytics") },
  { title: "Messages", url: createPageUrl("StaffMessages") },
  { title: "Manage", url: createPageUrl("StaffManage") },
  { title: "Members", url: createPageUrl("StaffPeople") },
  { title: "Memberships", url: createPageUrl("Memberships") },
  { title: "Profile", url: createPageUrl("Profile") },
];

export default function Layout({ children, currentPageName }) {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [quickAccessOpen, setQuickAccessOpen] = useState(false);

  const { user } = useAuth();
  useAutoSync(user);

  const isAdmin = checkIsAdmin(user);
  const isManagerUp = checkIsManager(user);
  const isVolunteerUp = checkIsVolunteer(user);

  // Public pages render without staff chrome (sidebar, bottom nav, cosmic bg)
  const publicPages = ["Home", "About", "Events", "Videos", "Journal", "ArticleView", "Shop", "Concierge", "Memberships", "EventDetail"];
  const isPublicPage = publicPages.includes(currentPageName);

  if (isPublicPage) {
    return (
      <div className="min-h-screen bg-[#0f0a2e]">
        {/* Minimal public header */}
        <header className="sticky top-0 z-50"
          style={{
            backdropFilter: 'blur(40px)',
            WebkitBackdropFilter: 'blur(40px)',
            background: 'rgba(15, 10, 46, 0.82)',
            borderBottom: '1px solid rgba(114, 124, 255, 0.12)',
            boxShadow: '0 4px 24px rgba(0, 0, 0, 0.2)',
          }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-[72px]">
              <Link to={createPageUrl("Home")} className="flex items-center gap-3 group">
                <img src="/images/logo-icon.png" alt="District 216" className="h-9 w-9 group-hover:scale-110 transition-transform duration-300" />
                <img src="/images/logo-horizontal.png" alt="District 216" className="h-5 hidden sm:block opacity-90" />
              </Link>
              
              <div className="flex items-center gap-1">
                {[
                  { label: "Events", url: createPageUrl("Events") },
                  { label: "Videos", url: createPageUrl("Videos") },
                  { label: "Community", url: createPageUrl("Community") },
                  { label: "About", url: createPageUrl("About") },
                ].map(link => (
                  <Link key={link.label} to={link.url}>
                    <Button variant="ghost" size="sm" className="text-white/60 hover:text-white hover:bg-white/10 rounded-xl text-sm hidden md:inline-flex">
                      {link.label}
                    </Button>
                  </Link>
                ))}

                {user ? (
                  <>
                    {isVolunteerUp && (
                      <Link to={createPageUrl("StaffDashboard")}>
                        <Button variant="ghost" size="sm" className="text-[#727CFF] hover:text-white hover:bg-white/10 rounded-xl text-sm font-medium">
                          Staff Portal
                        </Button>
                      </Link>
                    )}
                    <Link to={createPageUrl("Profile")}>
                      <Button size="icon" variant="ghost" className="text-white/70 hover:text-white hover:bg-white/10 rounded-xl h-10 w-10">
                        <User className="w-[18px] h-[18px]" />
                      </Button>
                    </Link>
                  </>
                ) : (
                  <Link to={createPageUrl("Login")}>
                    <Button size="sm" className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white rounded-xl ml-2">
                      Sign In
                    </Button>
                  </Link>
                )}

                <button
                  onClick={() => setMenuOpen(true)}
                  className="text-white/70 hover:text-white p-2.5 hover:bg-white/10 rounded-xl transition-all duration-200 ml-1 md:hidden"
                >
                  <Menu className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Mobile menu for public pages */}
        <AnimatePresence>
          {menuOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[99] bg-black/50 backdrop-blur-md"
                onClick={() => setMenuOpen(false)}
              />
              <motion.div
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "spring", damping: 30, stiffness: 300 }}
                className="fixed top-0 right-0 bottom-0 z-[100] w-[300px] max-w-[85vw]"
                style={{ background: 'rgba(15,10,46,0.98)', borderLeft: '1px solid rgba(114, 124, 255, 0.12)' }}
              >
                <div className="flex flex-col h-full">
                  <div className="p-5 flex justify-end">
                    <button onClick={() => setMenuOpen(false)} className="text-white/50 hover:text-white p-2 hover:bg-white/10 rounded-xl">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <nav className="flex-1 px-4 space-y-1">
                    {[
                      { title: "Home", url: createPageUrl("Home") },
                      { title: "Events", url: createPageUrl("Events") },
                      { title: "Videos", url: createPageUrl("Videos") },
                      { title: "Community", url: createPageUrl("Community") },
                      { title: "Shop", url: createPageUrl("Shop") },
                      { title: "Concierge", url: createPageUrl("Concierge") },
                      { title: "About", url: createPageUrl("About") },
                      { title: "Memberships", url: createPageUrl("Memberships") },
                    ].map(item => (
                      <Link key={item.title} to={item.url} onClick={() => setMenuOpen(false)}
                        className="block text-white/70 hover:text-white hover:bg-white/[0.06] px-4 py-3 rounded-xl text-[15px]">
                        {item.title}
                      </Link>
                    ))}
                    {isVolunteerUp && (
                      <Link to={createPageUrl("StaffDashboard")} onClick={() => setMenuOpen(false)}
                        className="block text-[#727CFF] hover:text-white hover:bg-white/[0.06] px-4 py-3 rounded-xl text-[15px] font-medium mt-4 border-t border-white/[0.08] pt-4">
                        Staff Portal
                      </Link>
                    )}
                  </nav>
                  <div className="p-5">
                    {user ? (
                      <Link to={createPageUrl("Profile")} onClick={() => setMenuOpen(false)}>
                        <button className="w-full border border-white/[0.08] text-white py-3.5 rounded-xl text-sm font-medium hover:bg-white/[0.04] transition-all">
                          My Profile
                        </button>
                      </Link>
                    ) : (
                      <Link to={createPageUrl("Login")} onClick={() => setMenuOpen(false)}>
                        <button className="w-full d216-btn-primary text-white py-3.5 rounded-xl text-sm font-semibold">
                          Sign In
                        </button>
                      </Link>
                    )}
                  </div>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        <main>{children}</main>
        <SearchCommand isStaff={isVolunteerUp} isAdmin={isAdmin} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f0a2e] d216-page-bottom">
      {/* Cosmic Background */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute inset-0 bg-[#0f0a2e]" />
        <div className="absolute inset-0 opacity-30"
          style={{
            backgroundImage: `
              radial-gradient(1.5px 1.5px at 15% 25%, rgba(255,255,255,0.6), transparent),
              radial-gradient(1px 1px at 45% 65%, rgba(255,255,255,0.4), transparent),
              radial-gradient(1.5px 1.5px at 75% 15%, rgba(114,124,255,0.6), transparent),
              radial-gradient(1px 1px at 85% 55%, rgba(50,16,252,0.5), transparent),
              radial-gradient(2px 2px at 55% 85%, rgba(255,255,255,0.3), transparent),
              radial-gradient(1px 1px at 25% 75%, rgba(114,124,255,0.4), transparent)
            `,
            backgroundSize: '200px 200px, 150px 300px, 250px 250px, 300px 200px, 180px 280px, 220px 180px',
            animation: 'cosmic-drift 30s ease-in-out infinite'
          }}
        />
        <div className="absolute top-0 left-1/4 w-[600px] h-[600px] rounded-full opacity-[0.04]"
          style={{ background: 'radial-gradient(circle, #3210FC 0%, transparent 70%)' }}
        />
        <div className="absolute bottom-1/4 right-1/6 w-[400px] h-[400px] rounded-full opacity-[0.03]"
          style={{ background: 'radial-gradient(circle, #727CFF 0%, transparent 70%)' }}
        />
      </div>

      {/* Top Header */}
      <header className="sticky top-0 z-50"
        style={{
          backdropFilter: 'blur(40px)',
          WebkitBackdropFilter: 'blur(40px)',
          background: 'rgba(15, 10, 46, 0.82)',
          borderBottom: '1px solid rgba(114, 124, 255, 0.12)',
          boxShadow: '0 4px 24px rgba(0, 0, 0, 0.2)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-[72px]">
            <Link to={createPageUrl("Home")} className="flex items-center gap-3 group">
              <img 
                src="/images/logo-icon.png"
                alt="District 216"
                className="h-9 w-9 group-hover:scale-110 transition-transform duration-300"
              />
              <img 
                src="/images/logo-horizontal.png"
                alt="District 216"
                className="h-5 hidden sm:block opacity-90"
              />
            </Link>
            
            <div className="flex items-center gap-1">
              <Button 
                size="icon" 
                variant="ghost"
                onClick={() => setQuickAccessOpen(true)}
                className="text-white/70 hover:text-white hover:bg-white/10 rounded-xl h-10 w-10 transition-all duration-200"
              >
                <Grid3x3 className="w-[18px] h-[18px]" />
              </Button>

              <Link to={createPageUrl("StaffEvents")}>
                <Button 
                  size="icon" 
                  variant="ghost"
                  className="text-white/70 hover:text-white hover:bg-white/10 rounded-xl h-10 w-10 transition-all duration-200"
                >
                  <Calendar className="w-[18px] h-[18px]" />
                </Button>
              </Link>

              {isAdmin && <AdminQuickCreate />}

              {user && <NotificationBell user={user} />}

              <button 
                onClick={() => setMenuOpen(true)}
                className="text-white/70 hover:text-white p-2.5 hover:bg-white/10 rounded-xl transition-all duration-200 ml-1"
              >
                <Menu className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      <QuickAccessMenu 
        isOpen={quickAccessOpen}
        onClose={() => setQuickAccessOpen(false)}
        user={user}
      />

      {/* Sidebar Drawer Menu */}
      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="fixed inset-0 z-[99] bg-black/50 backdrop-blur-md"
              onClick={() => setMenuOpen(false)}
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="fixed top-0 right-0 bottom-0 z-[100] w-[340px] max-w-[90vw]"
              style={{
                background: 'linear-gradient(180deg, rgba(15,10,46,0.98) 0%, rgba(20,14,60,0.98) 100%)',
                borderLeft: '1px solid rgba(114, 124, 255, 0.12)',
                boxShadow: '-20px 0 60px rgba(0,0,0,0.5)',
              }}
            >
              <div className="flex flex-col h-full">
                <div className="p-5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#3210FC] to-[#727CFF] flex items-center justify-center">
                      <Sparkles className="w-4 h-4 text-white" />
                    </div>
                    <span className="text-white text-base font-semibold tracking-wide d216-heading">DISTRICT 216</span>
                  </div>
                  <button 
                    onClick={() => setMenuOpen(false)} 
                    className="text-white/50 hover:text-white p-2 hover:bg-white/10 rounded-xl transition-all"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="d216-divider mx-5" />

                <nav className="flex-1 overflow-y-auto py-4 px-3">
                  <div className="space-y-0.5">
                    {menuItems.map((item) => {
                      const isActive = location.pathname === item.url;
                      return (
                        <Link
                          key={item.title}
                          to={item.url}
                          onClick={() => setMenuOpen(false)}
                          className={`flex items-center justify-between text-[15px] px-4 py-3.5 rounded-xl transition-all duration-200 group ${
                            isActive
                              ? 'bg-[#3210FC]/15 text-white font-medium'
                              : 'text-white/70 hover:text-white hover:bg-white/[0.06]'
                          }`}
                        >
                          <span>{item.title}</span>
                          <ChevronRight className={`w-4 h-4 opacity-0 -translate-x-2 group-hover:opacity-50 group-hover:translate-x-0 transition-all duration-200 ${isActive ? 'opacity-50 translate-x-0' : ''}`} />
                        </Link>
                      );
                    })}
                  </div>
                  
                  {isAdmin && (
                    <div className="mt-6 pt-4">
                      <div className="d216-divider mb-4" />
                      <p className="text-[#727CFF]/70 text-[11px] uppercase tracking-[0.15em] font-medium px-4 mb-2">Admin</p>
                      {[
                        { title: "Admin Panel", url: createPageUrl("Admin") },
                        { title: "Settings", url: createPageUrl("StaffAdmin") },
                        { title: "Roadmap", url: createPageUrl("Roadmap") },
                      ].map((item) => (
                        <Link
                          key={item.title}
                          to={item.url}
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center justify-between text-[14px] text-[#727CFF]/80 hover:text-white hover:bg-white/[0.06] px-4 py-3 rounded-xl transition-all duration-200 group"
                        >
                          <span>{item.title}</span>
                          <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-50 transition-opacity" />
                        </Link>
                      ))}
                    </div>
                  )}
                </nav>

                <div className="p-5">
                  <Link to={createPageUrl("StaffCheckIn")} onClick={() => setMenuOpen(false)}>
                    <button className="w-full d216-btn-primary text-white py-4 text-sm font-semibold tracking-wider rounded-xl">
                      CHECK-IN STATION
                    </button>
                  </Link>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Desktop Sidebar Navigation */}
      <aside className="d216-sidebar-nav">
        <nav className="flex-1 py-4 px-3 overflow-y-auto">
          <p className="text-[#727CFF]/50 text-[10px] uppercase tracking-[0.15em] font-medium px-3 mb-2">Operations</p>
          <div className="space-y-0.5">
            {sidebarMainItems.map((item) => {
              const isActive = location.pathname === item.url;
              return (
                <Link
                  key={item.title}
                  to={item.url}
                  className={`flex items-center gap-3 text-[14px] px-3 py-2.5 rounded-xl transition-all duration-200 group ${
                    isActive
                      ? 'bg-[#3210FC]/15 text-white font-medium'
                      : 'text-white/60 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <item.icon className={`w-[18px] h-[18px] flex-shrink-0 ${isActive ? 'text-[#3210FC]' : 'text-white/40 group-hover:text-white/70'}`} />
                  <span className="truncate">{item.title}</span>
                </Link>
              );
            })}
          </div>

          <div className="my-4 mx-3">
            <div className="d216-divider" />
          </div>

          <p className="text-[#727CFF]/50 text-[10px] uppercase tracking-[0.15em] font-medium px-3 mb-2">Manage</p>
          <div className="space-y-0.5">
            {sidebarManageItems.map((item) => {
              const isActive = location.pathname === item.url;
              return (
                <Link
                  key={item.title}
                  to={item.url}
                  className={`flex items-center gap-3 text-[13px] px-3 py-2.5 rounded-xl transition-all duration-200 group ${
                    isActive
                      ? 'bg-[#3210FC]/15 text-white font-medium'
                      : 'text-white/50 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <item.icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-[#3210FC]' : 'text-white/30 group-hover:text-white/60'}`} />
                  <span className="truncate">{item.title}</span>
                </Link>
              );
            })}
          </div>

          {isAdmin && (
            <>
              <div className="my-4 mx-3">
                <div className="d216-divider" />
              </div>
              <p className="text-[#727CFF]/50 text-[10px] uppercase tracking-[0.15em] font-medium px-3 mb-2">Admin</p>
              <div className="space-y-0.5">
                {[
                  { title: "Admin Panel", url: createPageUrl("Admin"), icon: LayoutDashboard },
                  { title: "Settings", url: createPageUrl("StaffAdmin"), icon: Settings },
                  { title: "Roadmap", url: createPageUrl("Roadmap"), icon: Map },
                ].map((item) => (
                  <Link
                    key={item.title}
                    to={item.url}
                    className={`flex items-center gap-3 text-[13px] px-3 py-2 rounded-xl transition-all duration-200 group ${
                      location.pathname === item.url
                        ? 'bg-[#3210FC]/15 text-white font-medium'
                        : 'text-[#727CFF]/60 hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    <item.icon className={`w-4 h-4 flex-shrink-0 ${location.pathname === item.url ? 'text-[#3210FC]' : 'text-[#727CFF]/40'}`} />
                    <span className="truncate">{item.title}</span>
                  </Link>
                ))}
              </div>
            </>
          )}
        </nav>

        <div className="p-3 border-t border-white/[0.06]">
          <Link to={createPageUrl("Profile")}>
            <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-white/60 hover:text-white hover:bg-white/[0.06] transition-all">
              <User className="w-[18px] h-[18px]" />
              <span className="text-[13px] truncate">{user?.full_name || 'Profile'}</span>
            </div>
          </Link>
        </div>
      </aside>

      {/* Main Content */}
      <main className="d216-main">
        {children}
      </main>

      <SearchCommand isStaff={isVolunteerUp} isAdmin={isAdmin} />

      {/* Bottom Navigation — mobile/tablet only, iOS 27 floating toast tab bar */}
      <div
        className="d216-bottom-nav fixed bottom-0 left-0 right-0 z-50"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 10px)' }}
      >
        <motion.div
          layout
          className="flex items-center gap-1 px-2 py-1.5"
          style={{
            backdropFilter: 'blur(20px) saturate(1.8)',
            WebkitBackdropFilter: 'blur(20px) saturate(1.8)',
            background: 'rgba(20, 10, 40, 0.72)',
            border: '1px solid rgba(255, 255, 255, 0.18)',
            borderRadius: '999px',
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.15)',
            position: 'relative',
            overflow: 'hidden',
            pointerEvents: 'auto',
          }}
          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
        >
          {/* Top specular highlight */}
          <div style={{
            position: 'absolute', top: 0, left: 0, right: 0, height: '50%',
            background: 'linear-gradient(180deg, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0.03) 50%, transparent 100%)',
            borderRadius: '999px 999px 0 0',
            pointerEvents: 'none',
          }} />

          {navigationItems.map((item) => {
            const isActive = location.pathname === item.url;
            return (
              <Link key={item.title} to={item.url} className="relative z-10 flex-shrink-0">
                <motion.div
                  layout
                  className="flex items-center rounded-full"
                  style={{
                    background: isActive ? 'rgba(255, 255, 255, 0.15)' : 'transparent',
                    padding: isActive ? '9px 15px 9px 12px' : '10px',
                    gap: '6px',
                    transition: 'background 0.2s ease',
                  }}
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                >
                  <item.icon
                    className={`w-5 h-5 flex-shrink-0 transition-colors duration-200 ${
                      isActive ? 'text-white' : 'text-white/50'
                    }`}
                  />
                  <AnimatePresence initial={false} mode="popLayout">
                    {isActive && (
                      <motion.span
                        key={`label-${item.title}`}
                        initial={{ opacity: 0, maxWidth: 0 }}
                        animate={{ opacity: 1, maxWidth: 80 }}
                        exit={{ opacity: 0, maxWidth: 0 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="text-white text-[13px] font-semibold whitespace-nowrap overflow-hidden block"
                      >
                        {item.title}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.div>
              </Link>
            );
          })}
        </motion.div>
      </div>
    </div>
  );
}
import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Settings, DollarSign, Database, Image as ImageIcon, Users, Calendar, Shield, ExternalLink, Wrench } from "lucide-react";
import { createPageUrl } from "@/utils";
import { hasRole } from "@/lib/roles";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/api/supabaseClient";
import { subDays } from "date-fns";
import { useTonightEvent } from "@/hooks/useTonightEvent";
import CheckInKpiWidget from "@/components/staff/CheckInKpiWidget";

// Lazy load admin sub-pages inline
import AdminPlans from "./AdminPlans";
import AdminSubscriptions from "./AdminSubscriptions";
import StaffSync from "./StaffSync";
import AdminTools from "./AdminTools";

export default function StaffAdmin() {
  const navigate = useNavigate();
  const location = useLocation();
  
  const { user } = useAuth();

  const isAdmin = hasRole(user, 'admin');

  const { data: tonightEvent } = useTonightEvent();

  const { data: signInsStats = { tonight: 0, week: 0, allTime: 0 } } = useQuery({
    queryKey: ['sign-ins-kpi-admin', tonightEvent?.id],
    queryFn: async () => {
      const sevenDaysAgo = subDays(new Date(), 7).toISOString();
      const [weekRes, allRes] = await Promise.all([
        supabase.from('sign_ins').select('id', { count: 'exact', head: true }).gte('checked_in_at', sevenDaysAgo),
        supabase.from('sign_ins').select('id', { count: 'exact', head: true }),
      ]);
      let tonightCount = 0;
      if (tonightEvent?.id) {
        const { count } = await supabase.from('sign_ins').select('id', { count: 'exact', head: true }).eq('event_id', tonightEvent.id);
        tonightCount = count || 0;
      }
      return { tonight: tonightCount, week: weekRes.count || 0, allTime: allRes.count || 0 };
    },
    enabled: !!user,
    refetchInterval: 30_000,
  });

  const { data: tonightCapacity = { checkedIn: 0, max: null } } = useQuery({
    queryKey: ['tonight-capacity-admin', tonightEvent?.id],
    queryFn: async () => {
      const { count } = await supabase
        .from('event_check_ins')
        .select('id', { count: 'exact', head: true })
        .eq('event_id', tonightEvent.id)
        .is('checked_out_at', null);
      return { checkedIn: count || 0, max: tonightEvent.max_capacity || tonightEvent.capacity || null };
    },
    enabled: !!tonightEvent?.id,
    refetchInterval: 30_000,
  });

  // Determine which tab based on URL hash
  const hash = location.hash || "#plans";
  const activeTab = hash.replace("#", "") || "plans";

  const handleTabChange = (tab) => {
    navigate(`${createPageUrl("StaffAdmin")}#${tab}`);
  };

  if (!user) return null;

  if (!isAdmin) {
    return (
      <div className="d216-page">
        <div className="d216-main">
          <div className="d216-content-narrow">
            <Card className="bg-gradient-to-br from-red-900/20 to-transparent border-red-500/50 p-12 text-center">
              <Shield className="w-16 h-16 text-red-400 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-white mb-3">Admin Access Required</h2>
              <p className="text-red-300 mb-6">You need admin privileges to access this page.</p>
              <Button onClick={() => navigate(createPageUrl("StaffDashboard"))} className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white">
                Back to Dashboard
              </Button>
            </Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="d216-page">
      <div className="d216-main">
        <div className="d216-content-narrow">
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-white mb-2">Admin Settings</h1>
            <p className="text-gray-400">Manage plans, subscriptions, data sync, and media library</p>
          </div>

          <div className="mb-6">
            <CheckInKpiWidget
              signInsStats={signInsStats}
              tonightEvent={tonightEvent}
              tonightCapacity={tonightCapacity}
              onClick={() => navigate(createPageUrl("SignIns"))}
            />
          </div>

          {/* Admin Quick Shortcuts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <Card
              className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-4 cursor-pointer hover:border-[#3210FC] transition-all"
              onClick={() => navigate(createPageUrl("StaffEvents"))}
            >
              <Calendar className="w-6 h-6 text-[#727CFF] mb-2" />
              <p className="text-white text-sm font-medium">Events</p>
              <p className="text-[#727CFF] text-xs">Manage events</p>
            </Card>
            <Card
              className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-4 cursor-pointer hover:border-[#3210FC] transition-all"
              onClick={() => navigate(createPageUrl("StaffManage"))}
            >
              <Users className="w-6 h-6 text-[#727CFF] mb-2" />
              <p className="text-white text-sm font-medium">People</p>
              <p className="text-[#727CFF] text-xs">Members, volunteers, vendors</p>
            </Card>
            <Card
              className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-4 cursor-pointer hover:border-[#3210FC] transition-all"
              onClick={() => navigate(createPageUrl("MediaLibrary"))}
            >
              <ImageIcon className="w-6 h-6 text-[#727CFF] mb-2" />
              <p className="text-white text-sm font-medium">Media</p>
              <p className="text-[#727CFF] text-xs">Media library</p>
            </Card>
            <Card
              className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-4 cursor-pointer hover:border-[#3210FC] transition-all"
              onClick={() => navigate(createPageUrl("StaffDoorSales"))}
            >
              <ExternalLink className="w-6 h-6 text-[#727CFF] mb-2" />
              <p className="text-white text-sm font-medium">Door Sales</p>
              <p className="text-[#727CFF] text-xs">QR codes & tickets</p>
            </Card>
          </div>

          <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
            <TabsList className="grid grid-cols-4 w-full gap-2 bg-gray-900 border border-gray-800 p-1 h-auto">
              <TabsTrigger value="plans" className="text-xs sm:text-sm flex items-center justify-center gap-1 py-2">
                <DollarSign className="w-4 h-4" />
                <span className="hidden sm:inline">Plans</span>
              </TabsTrigger>
              <TabsTrigger value="subscriptions" className="text-xs sm:text-sm flex items-center justify-center gap-1 py-2">
                <Settings className="w-4 h-4" />
                <span className="hidden sm:inline">Subscriptions</span>
              </TabsTrigger>
              <TabsTrigger value="sync" className="text-xs sm:text-sm flex items-center justify-center gap-1 py-2">
                <Database className="w-4 h-4" />
                <span className="hidden sm:inline">Sync</span>
              </TabsTrigger>
              <TabsTrigger value="tools" className="text-xs sm:text-sm flex items-center justify-center gap-1 py-2">
                <Wrench className="w-4 h-4" />
                <span className="hidden sm:inline">Tools</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="plans" className="mt-6">
              <AdminPlans />
            </TabsContent>

            <TabsContent value="subscriptions" className="mt-6">
              <AdminSubscriptions />
            </TabsContent>

            <TabsContent value="sync" className="mt-6">
              <StaffSync />
            </TabsContent>

            <TabsContent value="tools" className="mt-6">
              <AdminTools />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}

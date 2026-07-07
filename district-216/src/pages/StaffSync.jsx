import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { hasRole } from "@/lib/roles";
import { ArrowLeft, RefreshCw, Database, AlertCircle, Check } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import WordPressSyncStatus from "../components/staff/WordPressSyncStatus";

export default function StaffSync() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [syncing, setSyncing] = useState({
    wordpress: false,
    circle: false
  });

  const { user } = useAuth();

  React.useEffect(() => {
    if (user && !hasRole(user, 'admin')) {
      navigate(createPageUrl("StaffDashboard"));
    }
  }, [user]);

  const { data: members } = useQuery({
    queryKey: ['all-members'],
    queryFn: async () => {
      const { data } = await supabase.from('members').select('*');
      return data || [];
    },
    initialData: [],
  });

  const { data: syncSettings } = useQuery({
    queryKey: ['sync-settings'],
    queryFn: async () => {
      const { data: settings } = await supabase.from('app_settings').select('*').eq('setting_key', 'last_sync');
      return settings[0] || null;
    },
    initialData: null,
  });

  const syncWordPressMutation = useMutation({
    mutationFn: async () => {
      const startedAt = Date.now();
      try {
        const { data: response, error } = await supabase.functions.invoke('sync-wordpress');
        if (error) throw error;
        await supabase.rpc('log_sync_run', {
          p_source: 'wordpress',
          p_status: 'success',
          p_trigger: 'manual',
          p_duration_ms: Date.now() - startedAt,
          p_records_seen: response?.synced ?? null,
          p_records_created: response?.created ?? null,
          p_records_updated: response?.updated ?? null,
          p_initiated_by: user?.email ?? null,
          p_details: response ?? null,
        });
        return response;
      } catch (err) {
        await supabase.rpc('log_sync_run', {
          p_source: 'wordpress',
          p_status: 'failure',
          p_trigger: 'manual',
          p_duration_ms: Date.now() - startedAt,
          p_error: err?.message || String(err),
          p_initiated_by: user?.email ?? null,
        });
        throw err;
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['all-members'] });
      queryClient.invalidateQueries({ queryKey: ['sync-settings'] });
      setSyncing(prev => ({ ...prev, wordpress: false }));
      toast.success(data.message || 'WordPress sync completed');
    },
    onError: (error) => {
      setSyncing(prev => ({ ...prev, wordpress: false }));
      toast.error(`WordPress sync failed: ${error.message}`);
    }
  });

  const syncCircleMutation = useMutation({
    mutationFn: async () => {
      const startedAt = Date.now();
      try {
        const { data: response, error } = await supabase.functions.invoke('sync-circle');
        if (error) throw error;
        await supabase.rpc('log_sync_run', {
          p_source: 'circle',
          p_status: 'success',
          p_trigger: 'manual',
          p_duration_ms: Date.now() - startedAt,
          p_records_seen: response?.synced ?? null,
          p_records_created: response?.created ?? null,
          p_records_updated: response?.updated ?? null,
          p_initiated_by: user?.email ?? null,
          p_details: response ?? null,
        });
        return response;
      } catch (err) {
        await supabase.rpc('log_sync_run', {
          p_source: 'circle',
          p_status: 'failure',
          p_trigger: 'manual',
          p_duration_ms: Date.now() - startedAt,
          p_error: err?.message || String(err),
          p_initiated_by: user?.email ?? null,
        });
        throw err;
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['all-members'] });
      queryClient.invalidateQueries({ queryKey: ['sync-settings'] });
      setSyncing(prev => ({ ...prev, circle: false }));
      toast.success(data.message || 'Circle.so sync completed');
    },
    onError: (error) => {
      setSyncing(prev => ({ ...prev, circle: false }));
      toast.error(`Circle.so sync failed: ${error.message}`);
    }
  });

  const handleWordPressSync = () => {
    setSyncing(prev => ({ ...prev, wordpress: true }));
    syncWordPressMutation.mutate();
  };

  const handleCircleSync = () => {
    setSyncing(prev => ({ ...prev, circle: true }));
    syncCircleMutation.mutate();
  };

  if (!user) {
    return null;
  }

  // Check if WordPress is configured (we know WORDPRESS_API_URL is set, checking if key is likely set)
  const wpConfigured = true; // Will show proper error in component if key missing

  const lastWpSync = members.length > 0 
    ? members.reduce((latest, m) => {
        if (!m.last_sync_date) return latest;
        const syncDate = new Date(m.last_sync_date);
        return !latest || syncDate > latest ? syncDate : latest;
      }, null)
    : null;

  return (
    <div className="min-h-screen pt-20 p-6">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={() => navigate(createPageUrl("StaffDashboard"))}
            className="text-[#727CFF] hover:text-white mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
          <h1 className="text-3xl font-bold text-white mb-2">Data Sync Settings</h1>
          <p className="text-[#727CFF]">Manage integrations with external platforms</p>
        </div>

        <div className="space-y-6">
          {/* WordPress/WooCommerce Sync */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <WordPressSyncStatus
              lastSync={lastWpSync}
              memberCount={members.length}
              onSync={handleWordPressSync}
              isSyncing={syncing.wordpress}
              isConfigured={wpConfigured}
            />
          </motion.div>

          {/* Circle.so Integration */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card className="bg-gradient-to-br from-purple-900/20 to-transparent border-purple-500/50 p-6">
              <div className="flex items-start gap-4">
                <div className="p-3 bg-purple-900/30 rounded-lg">
                  <Database className="w-8 h-8 text-purple-400" />
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-white mb-2">Circle.so Community Sync</h3>
                  <p className="text-purple-300 mb-4">
                    Sync community member data from Circle.so
                  </p>
                  <div className="bg-purple-900/20 rounded-lg p-4 space-y-2">
                    <div className="flex items-center gap-2 text-purple-200 text-sm">
                      <Check className="w-4 h-4 shrink-0" />
                      <span>Configured and ready</span>
                    </div>
                    <p className="text-purple-300 text-sm">
                      Syncs member profiles, bios, and profile photos
                    </p>
                  </div>
                  <Button
                    onClick={handleCircleSync}
                    disabled={syncing.circle}
                    className="mt-4 bg-purple-600 hover:bg-purple-700 text-white"
                  >
                    <RefreshCw className={`w-4 h-4 mr-2 ${syncing.circle ? 'animate-spin' : ''}`} />
                    {syncing.circle ? 'Syncing...' : 'Sync Circle.so Members'}
                  </Button>
                </div>
              </div>
            </Card>
          </motion.div>

          {/* Eventbrite Info */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="bg-gradient-to-br from-blue-900/20 to-transparent border-blue-500/50 p-6">
              <div className="flex items-start gap-4">
                <div className="p-3 bg-blue-900/30 rounded-lg">
                  <RefreshCw className="w-8 h-8 text-blue-400" />
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-white mb-2">Eventbrite Sync</h3>
                  <p className="text-blue-300 mb-4">
                    Eventbrite syncing is configured and available per-event
                  </p>
                  <div className="bg-blue-900/20 rounded-lg p-4 space-y-2">
                    <div className="flex items-center gap-2 text-blue-200 text-sm">
                      <Check className="w-4 h-4 shrink-0" />
                      <span>Configured and ready</span>
                    </div>
                    <p className="text-blue-300 text-sm">
                      Sync individual events from Event Management or use bulk import
                    </p>
                  </div>
                  <Button
                    onClick={() => navigate(createPageUrl("StaffEvents"))}
                    className="mt-4 bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    Go to Event Management
                  </Button>
                </div>
              </div>
            </Card>
          </motion.div>

          {/* Humanitix Info */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <Card className="bg-gradient-to-br from-purple-900/20 to-transparent border-purple-500/50 p-6">
              <div className="flex items-start gap-4">
                <div className="p-3 bg-purple-900/30 rounded-lg">
                  <AlertCircle className="w-8 h-8 text-purple-400" />
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-white mb-2">Humanitix Sync (Marquee Events)</h3>
                  <p className="text-purple-300 mb-4">
                    Sync ticket purchasers from Humanitix for Marquee events
                  </p>
                  <div className="bg-purple-900/20 rounded-lg p-4 space-y-2">
                    <p className="text-purple-200 text-sm font-semibold">Required:</p>
                    <ul className="text-purple-300 text-sm space-y-1 list-disc list-inside">
                      <li>HUMANITIX_API_KEY</li>
                    </ul>
                    <p className="text-purple-400 text-xs mt-2">
                      Set in Settings → Environment Variables
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          </motion.div>

          {/* Sync Best Practices */}
          <Card className="bg-gradient-to-br from-[#3210FC]/10 to-transparent border-white/[0.08] p-6">
            <h3 className="text-lg font-bold text-white mb-3">Sync Best Practices</h3>
            <div className="space-y-2 text-white/80 text-sm">
              <p>• <strong>WordPress Sync:</strong> Run daily or before major events to ensure member data is current</p>
              <p>• <strong>Eventbrite:</strong> Sync individual events 1-2 hours before event start time</p>
              <p>• <strong>Humanitix:</strong> Sync Marquee events the day before and again 1 hour before</p>
              <p>• <strong>Webhooks:</strong> Real-time updates are automatic when webhooks are properly configured</p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
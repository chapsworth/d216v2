import React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, AlertCircle, CheckCircle2, Database } from "lucide-react";

export default function WordPressSyncStatus({ 
  lastSync, 
  memberCount, 
  onSync, 
  isSyncing,
  isConfigured 
}) {
  if (!isConfigured) {
    return (
      <Card className="bg-gradient-to-br from-orange-900/20 to-transparent border-orange-500/50 p-6">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-orange-900/30 rounded-lg">
            <AlertCircle className="w-8 h-8 text-orange-400" />
          </div>
          <div className="flex-1">
            <h3 className="text-xl font-bold text-white mb-2">WordPress Not Configured</h3>
            <p className="text-orange-300 mb-4">
              WordPress/WooCommerce API credentials are required to sync member data.
            </p>
            <div className="bg-orange-900/20 rounded-lg p-4 space-y-2">
              <p className="text-orange-200 text-sm font-semibold">Required:</p>
              <ul className="text-orange-300 text-sm space-y-1 list-disc list-inside">
                <li>WORDPRESS_API_KEY (Application Password)</li>
              </ul>
            </div>
            <p className="text-orange-400 text-xs mt-3">
              Set these in Settings → Environment Variables
            </p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-6">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-white/[0.05] rounded-lg">
            <Database className="w-8 h-8 text-[#3210FC]" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-white">WordPress Sync</h3>
            <p className="text-[#727CFF] text-sm">WooCommerce Member Data</p>
          </div>
        </div>
        <Badge className="bg-green-600 text-white">
          <CheckCircle2 className="w-3 h-3 mr-1" />
          Configured
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-4">
        <div className="bg-[#0f0a2e]/50 rounded-lg p-4">
          <div className="text-3xl font-bold text-white mb-1">{memberCount || 0}</div>
          <div className="text-sm text-[#727CFF]">Members Synced</div>
        </div>
        <div className="bg-[#0f0a2e]/50 rounded-lg p-4">
          <div className="text-sm text-[#727CFF] mb-1">Last Sync</div>
          <div className="text-white font-semibold">
            {lastSync ? new Date(lastSync).toLocaleString() : 'Never'}
          </div>
        </div>
      </div>

      <Button
        onClick={onSync}
        disabled={isSyncing}
        className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
      >
        {isSyncing ? (
          <>
            <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
            Syncing...
          </>
        ) : (
          <>
            <RefreshCw className="w-4 h-4 mr-2" />
            Sync from WordPress
          </>
        )}
      </Button>
    </Card>
  );
}
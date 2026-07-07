import React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, AlertCircle, CheckCircle2, Ticket } from "lucide-react";
import { format } from "date-fns";

export default function HumanitixSyncCard({ 
  event, 
  onSync, 
  isSyncing,
  isConfigured 
}) {
  if (!event.humanitix_id) {
    return null;
  }

  if (!isConfigured) {
    return (
      <Card className="bg-gradient-to-br from-orange-900/20 to-transparent border-orange-500/50 p-4">
        <div className="flex items-center gap-3 mb-3">
          <AlertCircle className="w-5 h-5 text-orange-400" />
          <div>
            <p className="text-white font-semibold">Humanitix Not Configured</p>
            <p className="text-orange-300 text-sm">HUMANITIX_API_KEY required</p>
          </div>
        </div>
        <p className="text-orange-400 text-xs">
          Set HUMANITIX_API_KEY in Settings → Environment Variables
        </p>
      </Card>
    );
  }

  return (
    <Card className="bg-gradient-to-br from-purple-900/20 to-transparent border-purple-500/50 p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-purple-900/30 rounded-lg">
            <Ticket className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <p className="text-white font-semibold">Humanitix Sync</p>
            <p className="text-purple-300 text-xs">Marquee Event Ticketing</p>
          </div>
        </div>
        {event.humanitix_last_sync ? (
          <Badge className="bg-green-600 text-white text-xs">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Synced
          </Badge>
        ) : (
          <Badge variant="outline" className="border-purple-500 text-purple-300 text-xs">
            Not Synced
          </Badge>
        )}
      </div>

      {event.humanitix_last_sync && (
        <div className="bg-purple-900/20 rounded-lg p-3 mb-3">
          <p className="text-purple-300 text-xs mb-1">Last synced:</p>
          <p className="text-white text-sm font-semibold">
            {format(new Date(event.humanitix_last_sync), "MMM d, yyyy 'at' h:mm a")}
          </p>
        </div>
      )}

      <Button
        onClick={onSync}
        disabled={isSyncing}
        size="sm"
        className="w-full bg-purple-600 hover:bg-purple-700 text-white"
      >
        {isSyncing ? (
          <>
            <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
            Syncing...
          </>
        ) : (
          <>
            <RefreshCw className="w-4 h-4 mr-2" />
            Sync Humanitix Attendees
          </>
        )}
      </Button>
    </Card>
  );
}
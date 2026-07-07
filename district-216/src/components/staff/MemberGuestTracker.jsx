import React from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Users, AlertCircle, CheckCircle2 } from "lucide-react";

export default function MemberGuestTracker({ member, onDeductGuest }) {
  if (!member) {
    return (
      <Card className="bg-gradient-to-br from-orange-900/20 to-transparent border-orange-500/50 p-4">
        <div className="flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-orange-400" />
          <div>
            <p className="text-white font-semibold">Not a Member</p>
            <p className="text-orange-300 text-sm">This attendee is not linked to a membership</p>
          </div>
        </div>
      </Card>
    );
  }

  const hasGuestsAvailable = (member.guests_remaining || 0) > 0;
  const totalAllowance = member.annual_guest_allowance || 0;

  return (
    <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-4">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/[0.05] rounded-lg">
              <Users className="w-5 h-5 text-[#3210FC]" />
            </div>
            <div>
              <p className="text-white font-semibold">Member Guest Allowance</p>
              <Badge className="bg-[#3210FC] text-white text-xs capitalize mt-1">
                {member.membership_tier || 'Member'}
              </Badge>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="bg-[#0f0a2e]/50 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-white">{totalAllowance}</div>
            <div className="text-xs text-[#727CFF]">Annual</div>
          </div>
          <div className="bg-[#0f0a2e]/50 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-green-400">{member.guests_remaining || 0}</div>
            <div className="text-xs text-green-300">Remaining</div>
          </div>
          <div className="bg-[#0f0a2e]/50 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-purple-400">{totalAllowance - (member.guests_remaining || 0)}</div>
            <div className="text-xs text-purple-300">Used</div>
          </div>
        </div>

        {hasGuestsAvailable ? (
          <Button
            onClick={onDeductGuest}
            className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
          >
            <CheckCircle2 className="w-4 h-4 mr-2" />
            Check In Guest (Deduct 1)
          </Button>
        ) : (
          <div className="bg-red-900/20 border border-red-500/50 rounded-lg p-3 text-center">
            <AlertCircle className="w-5 h-5 text-red-400 mx-auto mb-1" />
            <p className="text-red-300 text-sm font-semibold">No Guests Remaining</p>
            <p className="text-red-400 text-xs mt-1">This member has used all annual guest passes</p>
          </div>
        )}

        {member.last_sync_date && (
          <p className="text-[#727CFF] text-xs text-center">
            Last synced from WordPress: {new Date(member.last_sync_date).toLocaleDateString()}
          </p>
        )}
      </div>
    </Card>
  );
}
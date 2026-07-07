import React from "react";
import { TrendingUp, ExternalLink } from "lucide-react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";

/**
 * CheckInKpiWidget
 *
 * Props:
 *   signInsStats   — { tonight, week, allTime }
 *   tonightEvent   — event object or null
 *   tonightCapacity — { checkedIn, max } or null/undefined
 *   onClick        — click handler (navigate to SignIns)
 */
export default function CheckInKpiWidget({ signInsStats = { tonight: 0, week: 0, allTime: 0 }, tonightEvent, tonightCapacity, onClick }) {
  return (
    <div className="mb-4 cursor-pointer" onClick={onClick}>
      <Card className="liquid-glass-modal border-0 p-4 hover:ring-1 hover:ring-[#3210FC]/40 transition-all">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#727CFF]" />
            <span className="text-white/60 text-xs font-medium uppercase tracking-wider">Sign-In Activity</span>
          </div>
          <span className="text-[#727CFF] text-xs flex items-center gap-1">
            View all <ExternalLink className="w-3 h-3" />
          </span>
        </div>
        <div className="grid grid-cols-3 gap-3 mb-3">
          <div className="text-center">
            <p className="text-2xl font-bold text-white">{signInsStats.tonight}</p>
            <p className="text-white/50 text-xs mt-0.5">Tonight</p>
          </div>
          <div className="text-center border-x border-white/[0.08]">
            <p className="text-2xl font-bold text-[#727CFF]">{signInsStats.week}</p>
            <p className="text-white/50 text-xs mt-0.5">Last 7 days</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-white">{signInsStats.allTime}</p>
            <p className="text-white/50 text-xs mt-0.5">All time</p>
          </div>
        </div>
        {tonightEvent && tonightCapacity?.max && tonightCapacity.max > 0 && (() => {
          const pct = Math.min((tonightCapacity.checkedIn / tonightCapacity.max) * 100, 100);
          const barColor = pct >= 95 ? 'bg-red-500' : pct >= 80 ? 'bg-amber-400' : 'bg-emerald-500';
          const textColor = pct >= 95 ? 'text-red-400' : pct >= 80 ? 'text-amber-400' : 'text-emerald-400';
          return (
            <div className="border-t border-white/[0.06] pt-3">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-white/50">Capacity</span>
                <span className={`font-semibold ${textColor}`}>
                  {tonightCapacity.checkedIn} / {tonightCapacity.max}
                </span>
              </div>
              <div className="h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                <motion.div
                  className={`h-full rounded-full ${barColor}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.8, ease: 'easeOut' }}
                />
              </div>
              <p className={`text-[10px] mt-1 ${textColor}`}>{Math.round(pct)}% full</p>
            </div>
          );
        })()}
      </Card>
    </div>
  );
}

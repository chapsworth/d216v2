import React from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin, Users, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";

const typeColors = {
  district_house: { badge: "bg-orange-500/15 text-orange-400 border border-orange-500/30", glow: "from-orange-500/20 to-amber-500/10", accent: "#f97316" },
  marquee: { badge: "bg-purple-500/15 text-purple-400 border border-purple-500/30", glow: "from-purple-500/20 to-pink-500/10", accent: "#a855f7" },
  online: { badge: "bg-blue-500/15 text-blue-400 border border-blue-500/30", glow: "from-blue-500/20 to-cyan-500/10", accent: "#3b82f6" }
};

const typeLabels = {
  district_house: "TDH",
  marquee: "Marquee",
  online: "Online"
};

const categoryColors = {
  interview: { bg: "bg-cyan-500/15", text: "text-cyan-400", border: "border-cyan-500/30" },
  workshop: { bg: "bg-pink-500/15", text: "text-pink-400", border: "border-pink-500/30" },
  panel: { bg: "bg-amber-500/15", text: "text-amber-400", border: "border-amber-500/30" },
  roundtable: { bg: "bg-red-500/15", text: "text-red-400", border: "border-red-500/30" },
  screening: { bg: "bg-green-500/15", text: "text-green-400", border: "border-green-500/30" },
  experience: { bg: "bg-indigo-500/15", text: "text-indigo-400", border: "border-indigo-500/30" },
};

export default function EventCard({ event, index, onClick, compact = false, userRsvp, isPast }) {
  const colors = typeColors[event.event_type] || typeColors.district_house;
  const catColor = categoryColors[event.category];
  const eventDate = new Date(event.date);
  const isGoing = userRsvp?.status === 'going';

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: (index || 0) * 0.08 }}
    >
      <div 
        onClick={onClick}
        className={`group relative overflow-hidden rounded-2xl cursor-pointer d216-card-hover ${compact ? 'h-56' : ''}`}
        style={{
          background: 'rgba(50, 16, 252, 0.1)',
          border: `1px solid rgba(50, 16, 252, 0.3)`,
          borderRadius: 12,
        }}
      >
        {/* Background Image with gradient overlay */}
        {event.image_url ? (
          <div className="relative h-48 overflow-hidden">
            <img 
              src={event.image_url}
              alt={event.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0d0628]/95 via-[#0d0628]/40 to-transparent" />
            
            {/* Floating date pill */}
            <div className="absolute top-3 left-3 d216-date-pill">
              <div className="text-white font-bold text-sm leading-none">{format(eventDate, "d")}</div>
              <div className="text-white/70 text-[10px] font-semibold uppercase tracking-wider">{format(eventDate, "MMM")}</div>
            </div>

            {/* RSVP indicator */}
            {isGoing && (
              <div className="absolute top-3 right-3 bg-green-500/90 text-white text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                Going
              </div>
            )}

            {/* Past event overlay */}
            {isPast && (
              <div className="absolute inset-0 bg-[#0d0628]/50 flex items-center justify-center">
                <span className="text-white/40 text-xs font-semibold uppercase tracking-widest">Past Event</span>
              </div>
            )}
          </div>
        ) : (
          <div className={`relative ${compact ? '' : 'h-48'} overflow-hidden`}>
            <div className={`w-full h-full bg-gradient-to-br ${colors.glow} min-h-[120px]`} />
            <div className="absolute top-3 left-3 d216-date-pill">
              <div className="text-white font-bold text-sm leading-none">{format(eventDate, "d")}</div>
              <div className="text-white/70 text-[10px] font-semibold uppercase tracking-wider">{format(eventDate, "MMM")}</div>
            </div>
            {isGoing && (
              <div className="absolute top-3 right-3 bg-green-500/90 text-white text-[10px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                Going
              </div>
            )}
          </div>
        )}
        
        {/* Content */}
        <div className="p-4 space-y-3">
          {/* Badge row */}
          <div className="flex flex-wrap gap-1.5">
            <span className={`${colors.badge} text-[10px] font-semibold tracking-wider uppercase px-2.5 py-0.5 rounded-full`}>
              {typeLabels[event.event_type]}
            </span>
            {event.category && catColor && (
              <span className={`${catColor.bg} ${catColor.text} border ${catColor.border} text-[10px] font-semibold tracking-wider uppercase px-2.5 py-0.5 rounded-full capitalize`}>
                {event.category}
              </span>
            )}
          </div>

          <h3 className={`d216-heading font-bold text-white line-clamp-2 ${compact ? 'text-base' : 'text-lg'} group-hover:text-[#727CFF] transition-colors`}>
            {event.title}
          </h3>

          {!compact && event.description && (
            <p className="text-white/40 text-sm line-clamp-2 leading-relaxed">
              {event.description}
            </p>
          )}
          
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center gap-2.5 text-white/60 text-sm">
              <div className="d216-icon-box bg-[#3210FC]/15" style={{ width: 28, height: 28, borderRadius: 7 }}>
                <Calendar className="w-3.5 h-3.5 text-[#727CFF]" />
              </div>
              <span>{format(eventDate, "EEE, MMM d · h:mm a")}</span>
            </div>
            {event.location && (
              <div className="flex items-center gap-2.5 text-white/40 text-sm">
                <div className="d216-icon-box bg-[#727CFF]/10" style={{ width: 28, height: 28, borderRadius: 7 }}>
                  <MapPin className="w-3.5 h-3.5 text-[#727CFF]/70" />
                </div>
                <span className="truncate">{event.location}</span>
              </div>
            )}
            {event.speaker_names && event.speaker_names.length > 0 && (
              <div className="flex items-center gap-2.5 text-white/40 text-sm">
                <div className="d216-icon-box bg-[#727CFF]/10" style={{ width: 28, height: 28, borderRadius: 7 }}>
                  <Users className="w-3.5 h-3.5 text-[#727CFF]/70" />
                </div>
                <span className="truncate">{event.speaker_names.join(", ")}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
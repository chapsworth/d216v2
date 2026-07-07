import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Calendar, Clock, MapPin, Users, Tag, Crown, Edit, Trash2, 
  Star, ExternalLink, DollarSign 
} from "lucide-react";
import { format } from "date-fns";

export default function EventDetailsModal({ event, onClose, onEdit, onDelete }) {
  if (!event) return null;

  const eventTypeColors = {
    district_house: "bg-blue-500",
    marquee: "bg-purple-500",
    online: "bg-green-500"
  };

  const tierColors = {
    online: "from-pink-500 to-purple-600",
    tdh: "from-blue-500 to-cyan-600",
    marquee: "from-purple-500 to-pink-600",
    business: "from-indigo-600 to-purple-700"
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <DialogTitle className="text-white text-2xl mb-2 flex items-center gap-2">
                {event.title}
                {event.is_tonight_list && (
                  <Star className="w-5 h-5 text-yellow-500 fill-yellow-500" />
                )}
              </DialogTitle>
              <div className="flex flex-wrap gap-2">
                <Badge className={`${eventTypeColors[event.event_type]} text-white capitalize`}>
                  {event.event_type?.replace('_', ' ')}
                </Badge>
                {event.category && (
                  <Badge variant="outline" className="border-white/[0.08] text-[#727CFF] capitalize">
                    {event.category}
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => onEdit(event)}
                size="sm"
                variant="outline"
                className="border-white/[0.08] text-[#727CFF] hover:bg-white/[0.04]"
              >
                <Edit className="w-4 h-4 mr-1" />
                Edit
              </Button>
              <Button
                onClick={() => {
                  if (confirm('Delete this event?')) {
                    onDelete(event.id);
                    onClose();
                  }
                }}
                size="sm"
                variant="outline"
                className="border-red-500/50 text-red-400 hover:bg-red-900/30"
              >
                <Trash2 className="w-4 h-4 mr-1" />
                Delete
              </Button>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {/* Event Image */}
          {event.image_url && (
            <div className="rounded-lg overflow-hidden">
              <img 
                src={event.image_url} 
                alt={event.title}
                className="w-full h-64 object-cover"
              />
            </div>
          )}

          {/* Event Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-start gap-3 p-3 bg-white/[0.04] rounded-lg">
              <Calendar className="w-5 h-5 text-[#3210FC] mt-0.5" />
              <div>
                <p className="text-xs text-[#727CFF] mb-1">Date & Time</p>
                <p className="text-white font-medium">
                  {format(new Date(event.date), "EEEE, MMMM d, yyyy")}
                </p>
                <p className="text-white/80 text-sm">
                  {format(new Date(event.date), "h:mm a")}
                </p>
              </div>
            </div>

            {event.location && (
              <div className="flex items-start gap-3 p-3 bg-white/[0.04] rounded-lg">
                <MapPin className="w-5 h-5 text-[#3210FC] mt-0.5" />
                <div>
                  <p className="text-xs text-[#727CFF] mb-1">Location</p>
                  <p className="text-white font-medium">{event.location}</p>
                </div>
              </div>
            )}

            {event.max_attendees && (
              <div className="flex items-start gap-3 p-3 bg-white/[0.04] rounded-lg">
                <Users className="w-5 h-5 text-[#3210FC] mt-0.5" />
                <div>
                  <p className="text-xs text-[#727CFF] mb-1">Capacity</p>
                  <p className="text-white font-medium">{event.max_attendees} attendees</p>
                </div>
              </div>
            )}

            {event.required_tier && (
              <div className="flex items-start gap-3 p-3 bg-white/[0.04] rounded-lg">
                <Crown className="w-5 h-5 text-[#3210FC] mt-0.5" />
                <div>
                  <p className="text-xs text-[#727CFF] mb-1">Required Tier</p>
                  <Badge className={`bg-gradient-to-r ${tierColors[event.required_tier]} text-white capitalize`}>
                    {event.required_tier}
                  </Badge>
                </div>
              </div>
            )}
          </div>

          {/* Description */}
          {event.description && (
            <div className="p-4 bg-white/[0.04] rounded-lg">
              <h3 className="text-white font-semibold mb-2 flex items-center gap-2">
                <Tag className="w-4 h-4 text-[#3210FC]" />
                Description
              </h3>
              <p className="text-white/80">{event.description}</p>
            </div>
          )}

          {/* Speakers */}
          {event.speaker_names && event.speaker_names.length > 0 && (
            <div className="p-4 bg-white/[0.04] rounded-lg">
              <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
                <Users className="w-4 h-4 text-[#3210FC]" />
                Featured Speakers
              </h3>
              <div className="flex flex-wrap gap-2">
                {event.speaker_names.map((speaker, idx) => (
                  <Badge key={idx} variant="outline" className="border-[#3210FC] text-[#727CFF]">
                    {speaker}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Ticketing Links */}
          {(event.eventbrite_url || event.humanitix_url) && (
            <div className="p-4 bg-white/[0.04] rounded-lg">
              <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-[#3210FC]" />
                Ticket Links
              </h3>
              <div className="space-y-2">
                {event.eventbrite_url && (
                  <a 
                    href={event.eventbrite_url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-[#727CFF] hover:text-[#3210FC] transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Full Price (Eventbrite)</span>
                  </a>
                )}
                {event.eventbrite_discount_url && (
                  <a 
                    href={event.eventbrite_discount_url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-[#727CFF] hover:text-[#3210FC] transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>25% Off for Online Members (Eventbrite)</span>
                  </a>
                )}
                {event.humanitix_url && (
                  <a 
                    href={event.humanitix_url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-[#727CFF] hover:text-[#3210FC] transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Tickets (Humanitix)</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {/* Meta Information */}
          <div className="p-4 bg-white/[0.04] rounded-lg">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-[#727CFF]">Event ID</p>
                <p className="text-white font-mono">{event.id}</p>
              </div>
              <div>
                <p className="text-[#727CFF]">Created</p>
                <p className="text-white">{format(new Date(event.created_date), "MMM d, yyyy")}</p>
              </div>
              {event.eventbrite_id && (
                <div>
                  <p className="text-[#727CFF]">Eventbrite ID</p>
                  <p className="text-white font-mono">{event.eventbrite_id}</p>
                </div>
              )}
              {event.humanitix_id && (
                <div>
                  <p className="text-[#727CFF]">Humanitix ID</p>
                  <p className="text-white font-mono">{event.humanitix_id}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
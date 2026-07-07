import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Send, Users, AlertCircle } from "lucide-react";
import { supabase } from "@/api/supabaseClient";
import { toast } from "sonner";

export default function BulkMessageDialog({ isOpen, onClose, events, roles, assignments }) {
  const [filterType, setFilterType] = useState("all_confirmed");
  const [filterValue, setFilterValue] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);

  const getRecipientCount = () => {
    let filtered = assignments;

    switch (filterType) {
      case 'event':
        filtered = assignments.filter(a => a.event_id === filterValue);
        break;
      case 'role':
        filtered = assignments.filter(a => a.role_name === filterValue);
        break;
      case 'status':
        filtered = assignments.filter(a => a.status === filterValue);
        break;
      case 'all_confirmed':
        filtered = assignments.filter(a => a.status === 'confirmed');
        break;
      case 'all':
        filtered = assignments;
        break;
    }

    // Count unique emails
    const uniqueEmails = new Set(filtered.map(a => a.volunteer_email));
    return uniqueEmails.size;
  };

  const handleSend = async () => {
    if (!subject || !message) {
      toast.error('Please provide both subject and message');
      return;
    }

    setIsSending(true);

    try {
      const response = await supabase.functions.invoke('send-bulk-volunteer-message', {
        body: {
          filter_type: filterType,
          filter_value: filterValue,
          subject,
          message
        }
      });

      toast.success(response.data.message);
      onClose();
      setSubject("");
      setMessage("");
      setFilterType("all_confirmed");
      setFilterValue("");
    } catch (error) {
      toast.error(`Failed to send messages: ${error.message}`);
    } finally {
      setIsSending(false);
    }
  };

  const uniqueRoles = [...new Set(assignments.map(a => a.role_name))].filter(Boolean);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-[#0f0a2e] border-white/[0.08] max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-white text-xl">Send Bulk Message to Volunteers</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="bg-blue-900/20 border border-blue-500/30 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-blue-400 mt-0.5" />
              <div className="text-sm text-blue-200">
                <strong>Personalization Tags:</strong>
                <ul className="mt-1 space-y-1">
                  <li>• <code className="bg-blue-900/40 px-1 rounded">{'${name}'}</code> - Volunteer's name</li>
                  <li>• <code className="bg-blue-900/40 px-1 rounded">{'${email}'}</code> - Volunteer's email</li>
                  <li>• <code className="bg-blue-900/40 px-1 rounded">{'${role}'}</code> - Assigned role</li>
                </ul>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm text-[#727CFF] mb-2">Filter Recipients</label>
            <Select value={filterType} onValueChange={(value) => {
              setFilterType(value);
              setFilterValue("");
            }}>
              <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Volunteers</SelectItem>
                <SelectItem value="all_confirmed">All Confirmed Volunteers</SelectItem>
                <SelectItem value="event">By Event</SelectItem>
                <SelectItem value="role">By Role</SelectItem>
                <SelectItem value="status">By Status</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {filterType === 'event' && (
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Select Event</label>
              <Select value={filterValue} onValueChange={setFilterValue}>
                <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                  <SelectValue placeholder="Choose event..." />
                </SelectTrigger>
                <SelectContent>
                  {events.map(event => (
                    <SelectItem key={event.id} value={event.id}>
                      {event.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {filterType === 'role' && (
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Select Role</label>
              <Select value={filterValue} onValueChange={setFilterValue}>
                <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                  <SelectValue placeholder="Choose role..." />
                </SelectTrigger>
                <SelectContent>
                  {uniqueRoles.map(role => (
                    <SelectItem key={role} value={role}>
                      {role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {filterType === 'status' && (
            <div>
              <label className="block text-sm text-[#727CFF] mb-2">Select Status</label>
              <Select value={filterValue} onValueChange={setFilterValue}>
                <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                  <SelectValue placeholder="Choose status..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="confirmed">Confirmed</SelectItem>
                  <SelectItem value="declined">Declined</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="no_show">No Show</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] rounded-lg p-4">
            <div className="flex items-center gap-2 text-white">
              <Users className="w-5 h-5 text-[#727CFF]" />
              <span className="font-semibold">Recipients:</span>
              <Badge className="bg-[#3210FC] text-white ml-auto">
                {getRecipientCount()} volunteers
              </Badge>
            </div>
          </div>

          <div>
            <label className="block text-sm text-[#727CFF] mb-2">Subject *</label>
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Important update about your volunteer shift"
              className="bg-white/[0.05] border-white/[0.08] text-white"
            />
          </div>

          <div>
            <label className="block text-sm text-[#727CFF] mb-2">Message *</label>
            <Textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={`Hi \${name},\n\nThank you for volunteering with District 216! This is an update about your upcoming shift...\n\nBest regards,\nDistrict 216 Team`}
              className="bg-white/[0.05] border-white/[0.08] text-white"
              rows={10}
            />
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="flex-1 border-white/[0.08] text-[#727CFF]"
              disabled={isSending}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSend}
              disabled={isSending || !subject || !message || getRecipientCount() === 0}
              className="flex-1 bg-gradient-to-r from-green-600 to-emerald-600 text-white"
            >
              <Send className="w-4 h-4 mr-2" />
              {isSending ? 'Sending...' : `Send to ${getRecipientCount()} volunteers`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
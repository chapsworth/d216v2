import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { supabase } from "@/api/supabaseClient";
import {
  CommandDialog, CommandInput, CommandList,
  CommandEmpty, CommandGroup, CommandItem,
} from "@/components/ui/command";
import {
  Calendar, Users, LayoutDashboard, QrCode, ListChecks,
  CheckSquare, Ticket, MessageCircle, Settings, User,
  ShoppingBag, Sparkles, BookOpen, Video, Info, Crown,
  Plug, Image as ImageIcon, Search, UserCircle2,
} from "lucide-react";

const pages = [
  { name: "Home", icon: LayoutDashboard, group: "Pages" },
  { name: "Events", icon: Calendar, group: "Pages" },
  { name: "Community", icon: MessageCircle, group: "Pages" },
  { name: "Shop", icon: ShoppingBag, group: "Pages" },
  { name: "Concierge", icon: Sparkles, group: "Pages" },
  { name: "Videos", icon: Video, group: "Pages" },
  { name: "Journal", icon: BookOpen, group: "Pages" },
  { name: "Memberships", icon: Crown, group: "Pages" },
  { name: "About", icon: Info, group: "Pages" },
  { name: "Profile", icon: User, group: "Pages" },
  { name: "Notifications", icon: MessageCircle, group: "Pages" },
  { name: "StaffDashboard", label: "Staff Dashboard", icon: LayoutDashboard, group: "Staff", staff: true },
  { name: "StaffEvents", label: "Manage Events", icon: Calendar, group: "Staff", staff: true },
  { name: "StaffTonightList", label: "Tonight's List", icon: ListChecks, group: "Staff", staff: true },
  { name: "StaffCheckIn", label: "Check-In", icon: QrCode, group: "Staff", staff: true },
  { name: "StaffDoorSales", label: "Door Sales", icon: Ticket, group: "Staff", staff: true },
  { name: "StaffChecklist", label: "Checklist", icon: CheckSquare, group: "Staff", staff: true },
  { name: "StaffManage", label: "Manage", icon: Users, group: "Staff", staff: true },
  { name: "IntegrationDashboard", label: "Integrations", icon: Plug, group: "Admin", admin: true },
  { name: "MediaLibrary", label: "Media Library", icon: ImageIcon, group: "Admin", admin: true },
  { name: "Admin", label: "Admin Panel", icon: Settings, group: "Admin", admin: true },
];

export default function SearchCommand({ isStaff = false, isAdmin = false }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [members, setMembers] = useState([]);
  const [events, setEvents] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen(prev => !prev);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  // Live search members + events for staff once query is non-trivial.
  useEffect(() => {
    let cancelled = false;
    if (!isStaff || !open || query.trim().length < 2) {
      setMembers([]); setEvents([]); return;
    }
    const q = query.trim();
    const t = setTimeout(async () => {
      const like = `%${q}%`;
      const [mRes, eRes] = await Promise.all([
        supabase
          .from("members")
          .select("id, full_name, email, membership_tier")
          .or(`full_name.ilike.${like},email.ilike.${like}`)
          .limit(8),
        supabase
          .from("events")
          .select("id, title, event_date")
          .ilike("title", like)
          .order("event_date", { ascending: false })
          .limit(6),
      ]);
      if (cancelled) return;
      setMembers(mRes.data || []);
      setEvents(eRes.data || []);
    }, 180);
    return () => { cancelled = true; clearTimeout(t); };
  }, [query, open, isStaff]);

  const visiblePages = pages.filter(p => {
    if (p.admin) return isAdmin;
    if (p.staff) return isStaff;
    return true;
  });

  const handleSelect = (pageName) => {
    setOpen(false);
    navigate(createPageUrl(pageName));
  };

  const groups = [...new Set(visiblePages.map(p => p.group))];

  return (
    <CommandDialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setQuery(""); }}>
      <CommandInput
        placeholder={isStaff ? "Search pages, members, events…" : "Search pages…"}
        className="text-white"
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        {isStaff && members.length > 0 && (
          <CommandGroup heading="Members">
            {members.map((m) => (
              <CommandItem
                key={`m-${m.id}`}
                value={`member ${m.full_name} ${m.email}`}
                onSelect={() => { setOpen(false); navigate(createPageUrl("MemberProfile") + "?id=" + m.id); }}
                className="cursor-pointer"
              >
                <UserCircle2 className="mr-2 h-4 w-4 text-[#727CFF]" />
                <span className="text-white">{m.full_name || m.email}</span>
                <span className="ml-2 text-xs text-white/40">{m.email}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {isStaff && events.length > 0 && (
          <CommandGroup heading="Events">
            {events.map((ev) => (
              <CommandItem
                key={`e-${ev.id}`}
                value={`event ${ev.title}`}
                onSelect={() => { setOpen(false); navigate(createPageUrl("EventDetail") + "?id=" + ev.id); }}
                className="cursor-pointer"
              >
                <Calendar className="mr-2 h-4 w-4 text-[#727CFF]" />
                <span className="text-white">{ev.title}</span>
                {ev.event_date && (
                  <span className="ml-2 text-xs text-white/40">
                    {new Date(ev.event_date).toLocaleDateString()}
                  </span>
                )}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {groups.map(group => (
          <CommandGroup key={group} heading={group}>
            {visiblePages.filter(p => p.group === group).map(page => (
              <CommandItem
                key={page.name}
                onSelect={() => handleSelect(page.name)}
                className="cursor-pointer"
              >
                <page.icon className="mr-2 h-4 w-4 text-[#727CFF]" />
                <span>{page.label || page.name}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  );
}

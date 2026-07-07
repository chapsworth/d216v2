import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { UserCheck, Users } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { hasRole } from "@/lib/roles";

/**
 * Shared tab strip rendered at the top of the Volunteer hub pages so users can
 * jump between "Tonight" (StaffVolunteers) and "Roles & Shifts"
 * (StaffVolunteerManagement) without bouncing back through the dashboard.
 *
 * @param {{ active: 'tonight' | 'manage' }} props
 */
export default function VolunteerHubTabs({ active }) {
  const { user } = useAuth();
  const canManage = hasRole(user, "manager");

  const tabs = [
    {
      key: "tonight",
      label: "Tonight",
      icon: UserCheck,
      href: createPageUrl("StaffVolunteers"),
    },
    canManage && {
      key: "manage",
      label: "Roles & Shifts",
      icon: Users,
      href: createPageUrl("StaffVolunteerManagement"),
    },
  ].filter(Boolean);

  if (tabs.length < 2) return null;

  return (
    <div className="mb-6 flex flex-wrap gap-2 rounded-xl border border-white/[0.06] bg-white/[0.03] p-1">
      {tabs.map((t) => {
        const isActive = t.key === active;
        const Icon = t.icon;
        return (
          <Link
            key={t.key}
            to={t.href}
            className={[
              "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-[#3210FC] text-white"
                : "text-white/60 hover:bg-white/[0.06] hover:text-white",
            ].join(" ")}
          >
            <Icon className="h-4 w-4" />
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}

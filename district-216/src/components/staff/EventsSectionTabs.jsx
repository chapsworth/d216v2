import React from "react";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Calendar, ListChecks, QrCode } from "lucide-react";

const tabs = [
  { title: "Manage", url: createPageUrl("StaffEvents"), icon: Calendar },
  { title: "Tonight", url: createPageUrl("StaffTonightList"), icon: ListChecks },
  { title: "Check-In", url: createPageUrl("StaffCheckIn"), icon: QrCode },
];

export default function EventsSectionTabs() {
  const location = useLocation();

  return (
    <div className="flex gap-1 bg-white/[0.04] rounded-xl p-1 mb-6">
      {tabs.map((tab) => {
        const isActive = location.pathname === tab.url;
        return (
          <Link
            key={tab.title}
            to={tab.url}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 flex-1 justify-center ${
              isActive
                ? "bg-[#3210FC] text-white shadow-lg shadow-[#3210FC]/25"
                : "text-white/50 hover:text-white hover:bg-white/[0.06]"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            <span>{tab.title}</span>
          </Link>
        );
      })}
    </div>
  );
}

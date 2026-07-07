import React from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";

export default function Breadcrumb({ items }) {
  if (!items || items.length === 0) return null;

  return (
    <nav className="flex items-center gap-1.5 text-sm mb-4 flex-wrap">
      {items.map((item, i) => (
        <React.Fragment key={i}>
          {i > 0 && <ChevronRight className="w-3.5 h-3.5 text-white/20 flex-shrink-0" />}
          {item.href && i < items.length - 1 ? (
            <Link
              to={item.href}
              className="text-[#727CFF] hover:text-white transition-colors truncate max-w-[200px]"
            >
              {item.label}
            </Link>
          ) : (
            <span className="text-white/50 truncate max-w-[250px]">{item.label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}

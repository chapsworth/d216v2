import React from "react";
import { Card } from "@/components/ui/card";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export default function StatsWidget({ 
  icon: Icon, 
  title, 
  value, 
  subtitle, 
  color, 
  bgColor, 
  onClick, 
  isActive 
}) {
  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className="aspect-square"
    >
      <Card
        onClick={onClick}
        className={cn(
          "cursor-pointer transition-all h-full flex flex-col justify-between p-4",
          `bg-gradient-to-br ${bgColor} border-2`,
          isActive ? `${color} shadow-lg` : `${color}/50 hover:${color}`,
          "hover:shadow-xl"
        )}
      >
        <div className="flex items-start justify-between mb-2">
          <Icon className={cn("w-8 h-8", isActive ? "text-white" : "text-[#727CFF]")} />
        </div>
        
        <div>
          <div className={cn("text-3xl font-bold mb-1", isActive ? "text-white" : "text-white")}>
            {value}
          </div>
          <div className={cn("text-sm font-semibold mb-1", isActive ? "text-white" : "text-white")}>
            {title}
          </div>
          <div className={cn("text-xs truncate", isActive ? "text-white/80" : "text-[#727CFF]")}>
            {subtitle}
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
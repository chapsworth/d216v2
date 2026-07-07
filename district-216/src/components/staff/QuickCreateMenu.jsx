import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Plus, Calendar, Users, CheckSquare, UserPlus, Package, Sparkles, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function QuickCreateMenu({ onCreateEvent, onCreateVolunteer, onCreateComp, onCreateTask, onCreateVendor }) {
  const [isOpen, setIsOpen] = useState(false);

  const quickActions = [
    {
      icon: Calendar,
      label: "New Event",
      description: "Create a new event",
      color: "from-blue-500 to-cyan-600",
      action: () => {
        setIsOpen(false);
        onCreateEvent();
      }
    },
    {
      icon: Users,
      label: "Add Volunteer",
      description: "Add event volunteer",
      color: "from-indigo-500 to-purple-600",
      action: () => {
        setIsOpen(false);
        onCreateVolunteer();
      }
    },
    {
      icon: UserPlus,
      label: "Add Comp",
      description: "Add comp guest",
      color: "from-purple-500 to-pink-600",
      action: () => {
        setIsOpen(false);
        onCreateComp();
      }
    },
    {
      icon: CheckSquare,
      label: "Add Task",
      description: "Create checklist task",
      color: "from-pink-500 to-rose-600",
      action: () => {
        setIsOpen(false);
        onCreateTask();
      }
    },
    {
      icon: Package,
      label: "Add Vendor",
      description: "Add event vendor",
      color: "from-cyan-500 to-blue-600",
      action: () => {
        setIsOpen(false);
        onCreateVendor();
      }
    }
  ];

  return (
    <div className="relative">
      <Button
        onClick={() => setIsOpen(!isOpen)}
        className="bg-gradient-to-r from-[#3210FC] to-[#727CFF] hover:from-[#2808d4] hover:to-[#5a6ce6] text-white shadow-lg hover:shadow-xl transition-all"
        size="lg"
      >
        {isOpen ? (
          <>
            <X className="w-5 h-5 mr-2" />
            Close Menu
          </>
        ) : (
          <>
            <Plus className="w-5 h-5 mr-2" />
            Quick Create
          </>
        )}
      </Button>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40"
              onClick={() => setIsOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="fixed md:absolute top-20 md:top-full left-4 right-4 md:left-auto md:right-0 mt-2 z-50 max-w-[320px] md:w-[320px] mx-auto md:mx-0"
            >
              <Card className="bg-[#0f0a2e] border-white/[0.08] p-3 shadow-2xl">
                <div className="flex items-center gap-2 mb-3 pb-3 border-b border-white/[0.08]">
                  <Sparkles className="w-5 h-5 text-[#3210FC]" />
                  <h3 className="text-white font-semibold">Quick Create</h3>
                </div>
                
                <div className="space-y-2">
                  {quickActions.map((action, idx) => {
                    const Icon = action.icon;
                    return (
                      <motion.button
                        key={action.label}
                        onClick={action.action}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        className="w-full text-left p-3 rounded-lg hover:bg-white/[0.05] transition-all group"
                      >
                        <div className="flex items-start gap-3">
                          <div className={`p-2 bg-gradient-to-br ${action.color} rounded-lg group-hover:scale-110 transition-transform`}>
                            <Icon className="w-4 h-4 text-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="text-white font-medium text-sm group-hover:text-[#3210FC] transition-colors">
                              {action.label}
                            </h4>
                            <p className="text-[#727CFF] text-xs">{action.description}</p>
                          </div>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </Card>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
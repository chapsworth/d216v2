import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Plus, Calendar, Video, BookOpen, Package2, Users, FileText, Image, X, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import EventFormModal from "../events/EventFormModal";

export default function AdminQuickCreate() {
  const [isOpen, setIsOpen] = useState(false);
  const [showEventForm, setShowEventForm] = useState(false);
  const navigate = useNavigate();

  const createActions = [
    {
      icon: Calendar,
      label: "Event",
      description: "Create new event",
      color: "from-blue-500 to-cyan-600",
      action: () => {
        setIsOpen(false);
        setShowEventForm(true);
      }
    },
    {
      icon: Video,
      label: "Video",
      description: "Add video content",
      color: "from-red-500 to-pink-600",
      action: () => {
        setIsOpen(false);
        navigate(createPageUrl("Videos"));
      }
    },
    {
      icon: BookOpen,
      label: "Article",
      description: "Write journal post",
      color: "from-purple-500 to-indigo-600",
      action: () => {
        setIsOpen(false);
        navigate(createPageUrl("Journal"));
      }
    },
    {
      icon: Package2,
      label: "Product",
      description: "Add shop item",
      color: "from-green-500 to-emerald-600",
      action: () => {
        setIsOpen(false);
        navigate(createPageUrl("Shop"));
      }
    },
    {
      icon: Users,
      label: "Vendor",
      description: "Add new vendor",
      color: "from-orange-500 to-amber-600",
      action: () => {
        setIsOpen(false);
        navigate(createPageUrl("StaffVendors"));
      }
    },
    {
      icon: FileText,
      label: "Subscription Plan",
      description: "Create membership tier",
      color: "from-yellow-500 to-orange-500",
      action: () => {
        setIsOpen(false);
        navigate(createPageUrl("AdminPlans"));
      }
    },
    {
      icon: Image,
      label: "Media",
      description: "Upload media file",
      color: "from-cyan-500 to-blue-500",
      action: () => {
        setIsOpen(false);
        navigate(createPageUrl("MediaLibrary"));
      }
    }
  ];

  return (
    <>
      <div className="relative">
        <Button
          onClick={() => setIsOpen(!isOpen)}
          size="icon"
          variant="ghost"
          className="text-white hover:text-white hover:bg-[#3210FC] hover:scale-110 transition-all duration-200 relative"
        >
          {isOpen ? <X className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
        </Button>

        <AnimatePresence>
          {isOpen && (
            <>
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsOpen(false)}
                className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
              />

              {/* Dropdown Menu */}
              <motion.div
                initial={{ opacity: 0, y: -10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.95 }}
                className="fixed top-16 right-4 z-50 w-[320px]"
              >
                <Card className="bg-[#0f0a2e] border-white/[0.08] p-3 shadow-2xl">
                  <div className="flex items-center gap-2 mb-3 pb-3 border-b border-white/[0.08]">
                    <Sparkles className="w-5 h-5 text-[#3210FC]" />
                    <h3 className="text-white font-semibold">Quick Create</h3>
                  </div>

                  <div className="space-y-2 max-h-[70vh] overflow-y-auto">
                    {createActions.map((action, idx) => {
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
                            <div className={`p-2 bg-gradient-to-br ${action.color} rounded-lg group-hover:scale-110 transition-transform flex-shrink-0`}>
                              <Icon className="w-4 h-4 text-white" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="text-white font-medium text-sm group-hover:text-[#3210FC] transition-colors">
                                {action.label}
                              </h4>
                              <p className="text-[#727CFF] text-xs truncate">{action.description}</p>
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

      {/* Event Form Modal */}
      {showEventForm && (
        <EventFormModal
          onClose={() => setShowEventForm(false)}
        />
      )}
    </>
  );
}
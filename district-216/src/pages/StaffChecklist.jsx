import React, { useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { hasRole } from "@/lib/roles";
import { 
  ArrowLeft, Plus, CheckSquare, Square, Trash2, 
  AlertCircle, User, Clock, CheckCircle2, Edit
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useTonightEvent } from "@/hooks/useTonightEvent";

export default function StaffChecklist() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showAddTask, setShowAddTask] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  const { user } = useAuth();

  React.useEffect(() => {
    if (user && !hasRole(user, 'volunteer')) {
      navigate(createPageUrl("StaffDashboard"));
    }
  }, [user]);

  const { data: tonightEvent } = useTonightEvent();

  const { data: tasks } = useQuery({
    queryKey: ['checklist-tasks', tonightEvent?.id],
    queryFn: async () => {
      const { data } = await supabase.from('event_checklist_tasks').select('*').eq('event_id', tonightEvent.id);
      return data || [];
    },
    initialData: [],
    enabled: !!tonightEvent,
  });

  const { data: volunteers } = useQuery({
    queryKey: ['event-volunteers', tonightEvent?.id],
    queryFn: async () => {
      const { data } = await supabase.from('volunteers').select('*').eq('event_id', tonightEvent.id);
      return data || [];
    },
    initialData: [],
    enabled: !!tonightEvent,
  });

  const createTaskMutation = useMutation({
    mutationFn: async (data) => {
      const { data: task, error } = await supabase.from('event_checklist_tasks').insert({
        ...data,
        event_id: tonightEvent.id,
        is_completed: false
      }).select().single();
      if (error) throw error;
      return task;
    },
    onSuccess: async (task) => {
      queryClient.invalidateQueries({ queryKey: ['checklist-tasks'] });
      setShowAddTask(false);
      setEditingTask(null);
      toast.success('Task added!');
      
      if (task.assigned_volunteer_email) {
        await supabase.from('notifications').insert({
          user_email: task.assigned_volunteer_email,
          title: "Task Assigned",
          message: `You've been assigned: ${task.task_name}`,
          type: "event"
        });
      }
    },
  });

  const addDefaultTasksMutation = useMutation({
    mutationFn: async () => {
      const defaultTasks = [
        // Equipment
        { task_name: "Pause Cameras", task_category: "equipment", priority: "high" },
        { task_name: "Turn off Gallery Lighting", task_category: "equipment", priority: "medium" },
        { task_name: "Turn off Projector & Screen", task_category: "equipment", priority: "medium" },
        
        // Breakdown
        { task_name: "Put Away Cameras", task_category: "breakdown", priority: "high" },
        { task_name: "Put Away Chairs", task_category: "breakdown", priority: "high" },
        { task_name: "Move Furniture Back", task_category: "breakdown", priority: "high" },
        { task_name: "Put Away Drinks & Coolers", task_category: "breakdown", priority: "medium" },
        
        // Cleaning
        { task_name: "Clean Up Food", task_category: "cleaning", priority: "high" },
        { task_name: "Clean Up Conference Room Table", task_category: "cleaning", priority: "high" },
        { task_name: "Wash Dishes & Wipe Counters", task_category: "cleaning", priority: "high" },
        
        // Security
        { task_name: "Turn off Lights", task_category: "security", priority: "high" },
        { task_name: "Lock Up", task_category: "security", priority: "high" },
      ];

      const promises = defaultTasks.map(task => 
        supabase.from('event_checklist_tasks').insert({
          ...task,
          event_id: tonightEvent.id,
          is_completed: false
        })
      );

      await Promise.all(promises);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['checklist-tasks'] });
      toast.success('Default tasks added!');
    },
    onError: (error) => {
      toast.error(`Failed to add tasks: ${error.message}`);
    }
  });

  const updateTaskMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const { data: result, error } = await supabase.from('event_checklist_tasks').update(data).eq('id', id).select().single();
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['checklist-tasks'] });
      setShowAddTask(false);
      setEditingTask(null); // Clear editing task state
      toast.success('Task updated!');
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('event_checklist_tasks').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['checklist-tasks'] });
      toast.success('Task deleted!');
    },
  });

  const handleToggleComplete = async (task) => {
    const isCompleting = !task.is_completed;
    await updateTaskMutation.mutateAsync({
      id: task.id,
      data: {
        is_completed: isCompleting,
        completed_at: isCompleting ? new Date().toISOString() : null,
        completed_by: isCompleting ? user.full_name : null
      }
    });

    // Notify volunteer if task completed
    if (isCompleting && task.assigned_volunteer_email) {
      await supabase.from('notifications').insert({
        user_email: task.assigned_volunteer_email,
        title: "Task Completed",
        message: `Your task "${task.task_name}" has been marked as complete!`,
        type: "event"
      });
    }
  };

  const handleSubmitTask = (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const volunteerEmail = formData.get('assigned_volunteer');
    const volunteer = volunteers.find(v => v.email === volunteerEmail);

    const data = {
      task_name: formData.get('task_name'),
      task_category: formData.get('task_category'),
      priority: formData.get('priority'),
      assigned_volunteer_email: volunteerEmail || null,
      assigned_volunteer_name: volunteer?.name || null,
      notes: formData.get('notes') || null
    };

    if (editingTask) {
      updateTaskMutation.mutate({ id: editingTask.id, data });
    } else {
      createTaskMutation.mutate(data);
    }
  };

  if (!user) {
    return null;
  }

  if (!tonightEvent) {
    return (
      <div className="min-h-screen p-6">
        <div className="max-w-4xl mx-auto">
          <Button
            variant="ghost"
            onClick={() => navigate(createPageUrl("StaffDashboard"))}
            className="text-[#727CFF] hover:text-white mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
          <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-12 text-center">
            <div className="w-16 h-16 rounded-2xl bg-white/[0.04] flex items-center justify-center mx-auto mb-5">
              <AlertCircle className="w-8 h-8 text-[#727CFF]" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-3">No Event Selected</h2>
            <p className="text-[#727CFF] mb-6">
              Please select an event as "Tonight's List" to manage the checklist
            </p>
            <Button 
              onClick={() => navigate(createPageUrl("StaffEvents"))}
              className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
            >
              Go to Event Management
            </Button>
          </Card>
        </div>
      </div>
    );
  }

  const categories = ['setup', 'breakdown', 'cleaning', 'equipment', 'security'];
  const tasksByCategory = categories.map(cat => ({
    category: cat,
    tasks: tasks.filter(t => t.task_category === cat)
  }));

  const completedCount = tasks.filter(t => t.is_completed).length;
  const totalCount = tasks.length;
  const progress = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

  return (
    <div className="min-h-screen pt-20 p-4 md:p-6">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={() => navigate(createPageUrl("StaffDashboard"))}
            className="text-[#727CFF] hover:text-white mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
          <div className="flex items-center gap-4 mb-2">
            <div className="w-14 h-14 rounded-2xl bg-[#3210FC]/15 flex items-center justify-center">
              <CheckSquare className="w-7 h-7 text-[#727CFF]" />
            </div>
            <div>
              <p className="text-[#727CFF]/60 text-sm font-medium tracking-[0.15em] uppercase mb-2">STAFF PORTAL</p>
              <h1 className="d216-heading text-3xl font-bold text-white mb-2">Event Checklist</h1>
              <p className="text-white/40 text-[15px]">{tonightEvent.title}</p>
            </div>
          </div>
        </div>

        {/* Progress Card */}
        <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="text-xl font-bold text-white">Progress</h3>
              <p className="text-[#727CFF] text-sm">
                {completedCount} of {totalCount} tasks completed
              </p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-white">{Math.round(progress)}%</div>
              <CheckCircle2 className="w-6 h-6 text-green-400 mx-auto mt-1" />
            </div>
          </div>
          <div className="w-full bg-white/[0.05] rounded-full h-3">
            <motion.div 
              className="bg-gradient-to-r from-[#3210FC] to-green-500 h-3 rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.5 }}
            />
          </div>
        </Card>

        {/* Action Buttons */}
        <div className="flex gap-3 mb-6">
          <Button
            onClick={() => {
              setEditingTask(null);
              setShowAddTask(true);
            }}
            className="flex-1 bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
          >
            <Plus className="w-5 h-5 mr-2" />
            Add Task
          </Button>
          {tasks.length === 0 && (
            <Button
              onClick={() => addDefaultTasksMutation.mutate()}
              disabled={addDefaultTasksMutation.isPending}
              variant="outline"
              className="flex-1 border-white/[0.08] text-[#727CFF]"
            >
              <CheckSquare className="w-5 h-5 mr-2" />
              {addDefaultTasksMutation.isPending ? 'Adding...' : 'Add Default Tasks'}
            </Button>
          )}
        </div>

        {/* Tasks by Category */}
        {tasksByCategory.map((group) => {
          if (group.tasks.length === 0) return null;
          return (
            <div key={group.category} className="mb-6">
              <h2 className="text-xl font-bold text-white mb-3 capitalize flex items-center gap-2">
                <CheckSquare className="w-5 h-5" />
                {group.category} ({group.tasks.length})
              </h2>
              <div className="space-y-3">
                {group.tasks.map((task, index) => (
                  <motion.div
                    key={task.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.02 }}
                  >
                    <Card className={`p-4 border-2 transition-all ${
                      task.is_completed 
                        ? 'bg-green-900/20 border-green-700/50 opacity-75' 
                        : 'bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] hover:border-[#3210FC]'
                    }`}>
                      <div className="flex items-start gap-3">
                        <button
                          onClick={() => handleToggleComplete(task)}
                          className="mt-1"
                        >
                          {task.is_completed ? (
                            <CheckSquare className="w-6 h-6 text-green-400" />
                          ) : (
                            <Square className="w-6 h-6 text-[#727CFF]" />
                          )}
                        </button>
                        
                        <div className="flex-1">
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex-1">
                              <h3 className={`text-lg font-semibold ${
                                task.is_completed ? 'text-gray-400 line-through' : 'text-white'
                              }`}>
                                {task.task_name}
                              </h3>
                              {task.notes && (
                                <p className="text-[#727CFF] text-sm mt-1">{task.notes}</p>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              {task.priority === 'high' && (
                                <Badge className="bg-red-600 text-white">High</Badge>
                              )}
                              {task.priority === 'medium' && (
                                <Badge className="bg-yellow-600 text-white">Med</Badge>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setEditingTask(task);
                                  setShowAddTask(true);
                                }}
                                className="border-white/[0.08] text-[#727CFF]"
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  if (window.confirm('Are you sure you want to delete this task?')) {
                                    deleteTaskMutation.mutate(task.id);
                                  }
                                }}
                                className="text-red-400 hover:text-red-300"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                          
                          {task.assigned_volunteer_name && (
                            <div className="flex items-center gap-2 text-sm text-white/80 bg-white/[0.04] rounded px-3 py-1 w-fit">
                              <User className="w-4 h-4 text-[#727CFF]" />
                              {task.assigned_volunteer_name}
                            </div>
                          )}
                          
                          {task.is_completed && task.completed_by && (
                            <div className="flex items-center gap-2 text-sm text-green-400 mt-2">
                              <Clock className="w-4 h-4" />
                              Completed by {task.completed_by}
                            </div>
                          )}
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                ))}
              </div>
            </div>
          );
        })}

        {tasks.length === 0 && (
          <Card className="bg-gradient-to-br from-[#3210FC]/20 to-transparent border-white/[0.08] p-12 text-center">
            <CheckSquare className="w-16 h-16 text-[#727CFF] mx-auto mb-4 opacity-50" />
            <p className="text-white/80">No tasks yet</p>
            <p className="text-[#727CFF] text-sm">Add tasks to start your event checklist</p>
          </Card>
        )}

        {/* Add/Edit Task Dialog */}
        <Dialog open={showAddTask} onOpenChange={(open) => {
          setShowAddTask(open);
          if (!open) setEditingTask(null); // Clear editingTask when dialog closes
        }}>
          <DialogContent className="bg-[#0f0a2e] border-white/[0.08]">
            <DialogHeader>
              <DialogTitle className="text-white">
                {editingTask ? 'Edit Task' : 'Add Checklist Task'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmitTask} className="space-y-4">
              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Task Name *</label>
                <Input
                  name="task_name"
                  defaultValue={editingTask?.task_name || ''}
                  placeholder="e.g., Set up chairs"
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  required
                />
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Category *</label>
                <Select name="task_category" defaultValue={editingTask?.task_category || "setup"} required>
                  <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="setup">Setup</SelectItem>
                    <SelectItem value="breakdown">Breakdown</SelectItem>
                    <SelectItem value="cleaning">Cleaning</SelectItem>
                    <SelectItem value="equipment">Equipment</SelectItem>
                    <SelectItem value="security">Security</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Priority *</label>
                <Select name="priority" defaultValue={editingTask?.priority || "medium"} required>
                  <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Assign to Volunteer</label>
                <Select name="assigned_volunteer" defaultValue={editingTask?.assigned_volunteer_email || ""}>
                  <SelectTrigger className="bg-white/[0.05] border-white/[0.08] text-white">
                    <SelectValue placeholder="Select volunteer..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={null}>Unassigned</SelectItem> {/* Use empty string for unassigned */}
                    {volunteers.map(v => (
                      <SelectItem key={v.id} value={v.email}>
                        {v.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm text-[#727CFF] mb-2">Notes</label>
                <Textarea
                  name="notes"
                  defaultValue={editingTask?.notes || ''}
                  placeholder="Additional details..."
                  className="bg-white/[0.05] border-white/[0.08] text-white"
                  rows={3}
                />
              </div>

              <Button type="submit" className="w-full bg-[#3210FC] hover:bg-[#3210FC]/90 text-white">
                {editingTask ? 'Update Task' : 'Add Task'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
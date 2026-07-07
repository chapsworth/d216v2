import React, { useMemo, useState } from "react";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { hasRole, isManager as checkIsManager } from "@/lib/roles";
import { notifyUsers, notifyAdmins } from "@/lib/notify";
import feedback from "@/lib/feedback";
import {
  ArrowLeft, Plus, CheckSquare, Square, Trash2, Edit, User, Clock,
  AlertCircle, ListChecks, Filter, Calendar, Sparkles, Search,
} from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { format, isPast, isToday } from "date-fns";

const PRIORITIES = [
  { value: "high", label: "High", color: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
  { value: "medium", label: "Medium", color: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  { value: "low", label: "Low", color: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30" },
];

const CATEGORIES = ["setup", "breakdown", "cleaning", "equipment", "security", "logistics", "marketing", "general"];

const GENERAL_EVENT_ID = "general";

export default function StaffTasks({ embedded = false }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const isStaff = hasRole(user, "volunteer");
  const isMgr = checkIsManager(user);

  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState(null);

  // Filters
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("open"); // open | done | all
  const [filterAssignee, setFilterAssignee] = useState("all"); // all | mine | unassigned | <email>
  const [filterEvent, setFilterEvent] = useState("all"); // all | general | <event_id>
  const [filterPriority, setFilterPriority] = useState("all");

  React.useEffect(() => {
    if (user && !isStaff) navigate(createPageUrl("StaffDashboard"));
  }, [user, isStaff, navigate]);

  // ── Data ──────────────────────────────────────────────────────────────
  const { data: tasks = [] } = useQuery({
    queryKey: ["all-staff-tasks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("event_checklist_tasks")
        .select("*")
        .order("created_date", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user,
    refetchInterval: 30_000,
  });

  const { data: events = [] } = useQuery({
    queryKey: ["staff-tasks-events"],
    queryFn: async () => {
      const { data } = await supabase
        .from("events")
        .select("id, title, date")
        .gte("date", new Date(Date.now() - 14 * 86400_000).toISOString())
        .order("date", { ascending: true })
        .limit(60);
      return data || [];
    },
    enabled: !!user,
  });

  const { data: staffUsers = [] } = useQuery({
    queryKey: ["staff-users-for-tasks"],
    queryFn: async () => {
      const { data } = await supabase
        .from("users")
        .select("email, full_name, role")
        .in("role", ["admin", "manager", "volunteer"])
        .order("full_name");
      return data || [];
    },
    enabled: !!user,
  });

  const eventById = useMemo(() => {
    const m = new Map();
    events.forEach((e) => m.set(e.id, e));
    return m;
  }, [events]);

  // ── Mutations ─────────────────────────────────────────────────────────
  const upsertMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      if (id) {
        const { error } = await supabase
          .from("event_checklist_tasks")
          .update(data)
          .eq("id", id);
        if (error) throw error;
        return { ...data, id };
      }
      const { data: row, error } = await supabase
        .from("event_checklist_tasks")
        .insert({ ...data, is_completed: false, completed: false })
        .select()
        .single();
      if (error) throw error;
      return row;
    },
    onSuccess: async (task, vars) => {
      queryClient.invalidateQueries({ queryKey: ["all-staff-tasks"] });
      setShowDialog(false);
      setEditing(null);
      feedback.success();
      toast.success(vars.id ? "Task updated" : "Task created");

      // Notify newly assigned staff (push + in-app + email) on create.
      if (!vars.id && task?.assigned_volunteer_email) {
        notifyUsers([task.assigned_volunteer_email], {
          title: "New task assigned to you",
          body: `${task.task_name}${task.priority === 'high' ? ' — HIGH PRIORITY' : ''}`,
          type: "task",
          actionUrl: "/StaffTasks",
          email: {
            type: "task_assigned",
            task_name: task.task_name,
            priority: task.priority,
            due_time: task.due_time,
            notes: task.notes,
            actor_name: user?.full_name || user?.email || "A manager",
          },
        }).catch(() => {});
      }
    },
    onError: (e) => { feedback.error(); toast.error(e.message); },
  });

  const toggleCompleteMutation = useMutation({
    mutationFn: async (task) => {
      const completing = !task.is_completed;
      const { error } = await supabase
        .from("event_checklist_tasks")
        .update({
          is_completed: completing,
          completed: completing,
          completed_at: completing ? new Date().toISOString() : null,
          completed_by: completing ? user.full_name || user.email : null,
        })
        .eq("id", task.id);
      if (error) throw error;
      return { task, completing };
    },
    onSuccess: async ({ task, completing }) => {
      queryClient.invalidateQueries({ queryKey: ["all-staff-tasks"] });
      if (completing) {
        feedback.success();
        // Notify the assignee (if someone else closed it) and managers.
        const recipients = new Set();
        if (task.assigned_volunteer_email && task.assigned_volunteer_email !== user.email) {
          recipients.add(task.assigned_volunteer_email);
        }
        if (recipients.size) {
          notifyUsers([...recipients], {
            title: "Task completed",
            body: `“${task.task_name}” was marked done by ${user?.full_name || user?.email}.`,
            type: "task_completed",
            actionUrl: "/StaffTasks",
            email: {
              type: "task_completed",
              task_name: task.task_name,
              actor_name: user?.full_name || user?.email,
            },
          }).catch(() => {});
        }
      } else {
        feedback.tap();
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from("event_checklist_tasks").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["all-staff-tasks"] });
      toast.success("Task deleted");
    },
  });

  // ── Derived ───────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    let list = tasks;

    if (filterStatus === "open") list = list.filter((t) => !t.is_completed);
    else if (filterStatus === "done") list = list.filter((t) => t.is_completed);

    if (filterAssignee === "mine") list = list.filter((t) => (t.assigned_volunteer_email || "").toLowerCase() === (user?.email || "").toLowerCase());
    else if (filterAssignee === "unassigned") list = list.filter((t) => !t.assigned_volunteer_email);
    else if (filterAssignee !== "all") list = list.filter((t) => t.assigned_volunteer_email === filterAssignee);

    if (filterEvent !== "all") list = list.filter((t) => (t.event_id || GENERAL_EVENT_ID) === filterEvent);

    if (filterPriority !== "all") list = list.filter((t) => (t.priority || "") === filterPriority);

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((t) =>
        (t.task_name || "").toLowerCase().includes(q) ||
        (t.notes || "").toLowerCase().includes(q) ||
        (t.assigned_volunteer_name || "").toLowerCase().includes(q)
      );
    }

    // Sort: incomplete first → priority (high>med>low) → due time → created
    const prioWeight = { high: 0, medium: 1, low: 2 };
    return [...list].sort((a, b) => {
      if (!!a.is_completed !== !!b.is_completed) return a.is_completed ? 1 : -1;
      const pa = prioWeight[a.priority] ?? 3;
      const pb = prioWeight[b.priority] ?? 3;
      if (pa !== pb) return pa - pb;
      if (a.due_time && b.due_time) return new Date(a.due_time) - new Date(b.due_time);
      if (a.due_time) return -1;
      if (b.due_time) return 1;
      return new Date(b.created_date || 0) - new Date(a.created_date || 0);
    });
  }, [tasks, filterStatus, filterAssignee, filterEvent, filterPriority, search, user?.email]);

  const stats = useMemo(() => {
    const open = tasks.filter((t) => !t.is_completed);
    const mine = open.filter((t) => (t.assigned_volunteer_email || "").toLowerCase() === (user?.email || "").toLowerCase());
    const overdue = open.filter((t) => t.due_time && isPast(new Date(t.due_time)) && !isToday(new Date(t.due_time)));
    const high = open.filter((t) => t.priority === "high");
    const dueToday = open.filter((t) => t.due_time && isToday(new Date(t.due_time)));
    return { total: tasks.length, open: open.length, done: tasks.length - open.length, mine: mine.length, overdue: overdue.length, high: high.length, dueToday: dueToday.length };
  }, [tasks, user?.email]);

  // ── Render ────────────────────────────────────────────────────────────
  if (!user) return null;

  return (
    <div className={embedded ? "" : "min-h-screen pt-20 p-4 md:p-6"}>
      <div className={embedded ? "" : "max-w-6xl mx-auto"}>
        {!embedded && (
          <div className="mb-6">
            <Button
              variant="ghost"
              onClick={() => navigate(createPageUrl("StaffDashboard"))}
              className="text-[#727CFF] hover:text-white mb-3"
            >
              <ArrowLeft className="w-4 h-4 mr-2" /> Back to Dashboard
            </Button>
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-[#3210FC]/15 flex items-center justify-center">
                  <ListChecks className="w-7 h-7 text-[#727CFF]" />
                </div>
                <div>
                  <p className="text-[#727CFF]/60 text-xs font-medium tracking-[0.15em] uppercase mb-1">STAFF PORTAL</p>
                  <h1 className="d216-heading text-3xl font-bold text-white">Tasks</h1>
                  <p className="text-white/40 text-[13px]">Assign, track, and check off work across all events.</p>
                </div>
              </div>
              {isMgr && (
                <Button
                  onClick={() => { setEditing(null); setShowDialog(true); }}
                  className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
                >
                  <Plus className="w-4 h-4 mr-2" /> New Task
                </Button>
              )}
            </div>
          </div>
        )}

        {embedded && isMgr && (
          <div className="flex justify-end mb-4">
            <Button
              onClick={() => { setEditing(null); setShowDialog(true); }}
              className="bg-[#3210FC] hover:bg-[#3210FC]/90 text-white"
            >
              <Plus className="w-4 h-4 mr-2" /> New Task
            </Button>
          </div>
        )}

        {/* Stat strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
          <StatPill label="Open" value={stats.open} icon={Square} color="text-[#727CFF]" />
          <StatPill label="My open" value={stats.mine} icon={User} color="text-cyan-300" onClick={() => setFilterAssignee("mine")} />
          <StatPill label="High priority" value={stats.high} icon={AlertCircle} color="text-rose-300" onClick={() => { setFilterPriority("high"); setFilterStatus("open"); }} />
          <StatPill label="Due today" value={stats.dueToday} icon={Clock} color="text-amber-300" />
        </div>

        {/* Filter bar */}
        <Card className="bg-white/[0.02] border-white/[0.06] p-3 mb-5">
          <div className="flex flex-wrap gap-2 items-center">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tasks…"
                className="pl-8 bg-white/[0.04] border-white/[0.06] text-white placeholder:text-white/40 h-9"
              />
            </div>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[130px] h-9 bg-white/[0.04] border-white/[0.06] text-white"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="open">Open</SelectItem><SelectItem value="done">Done</SelectItem><SelectItem value="all">All</SelectItem></SelectContent>
            </Select>
            <Select value={filterAssignee} onValueChange={setFilterAssignee}>
              <SelectTrigger className="w-[160px] h-9 bg-white/[0.04] border-white/[0.06] text-white"><SelectValue placeholder="Assignee" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All assignees</SelectItem>
                <SelectItem value="mine">Assigned to me</SelectItem>
                <SelectItem value="unassigned">Unassigned</SelectItem>
                {staffUsers.map((u) => (
                  <SelectItem key={u.email} value={u.email}>{u.full_name || u.email}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterEvent} onValueChange={setFilterEvent}>
              <SelectTrigger className="w-[180px] h-9 bg-white/[0.04] border-white/[0.06] text-white"><SelectValue placeholder="Event" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All events</SelectItem>
                <SelectItem value={GENERAL_EVENT_ID}>General (no event)</SelectItem>
                {events.map((ev) => (
                  <SelectItem key={ev.id} value={ev.id}>{ev.title} · {ev.date ? format(new Date(ev.date), "MMM d") : ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterPriority} onValueChange={setFilterPriority}>
              <SelectTrigger className="w-[130px] h-9 bg-white/[0.04] border-white/[0.06] text-white"><SelectValue placeholder="Priority" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All priorities</SelectItem>
                {PRIORITIES.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
              </SelectContent>
            </Select>
            {(filterStatus !== "open" || filterAssignee !== "all" || filterEvent !== "all" || filterPriority !== "all" || search) && (
              <Button size="sm" variant="ghost" onClick={() => { setFilterStatus("open"); setFilterAssignee("all"); setFilterEvent("all"); setFilterPriority("all"); setSearch(""); }} className="text-white/60 h-9">
                Clear
              </Button>
            )}
          </div>
        </Card>

        {/* Task list */}
        {filtered.length === 0 ? (
          <Card className="bg-white/[0.02] border-white/[0.06] p-10 text-center">
            <Sparkles className="w-8 h-8 text-[#727CFF]/60 mx-auto mb-3" />
            <p className="text-white/60">No tasks match these filters.</p>
            {isMgr && (
              <Button onClick={() => { setEditing(null); setShowDialog(true); }} className="mt-4 bg-[#3210FC] hover:bg-[#3210FC]/90">
                <Plus className="w-4 h-4 mr-2" /> Create the first task
              </Button>
            )}
          </Card>
        ) : (
          <div className="space-y-2">
            {filtered.map((task, i) => (
              <TaskRow
                key={task.id}
                task={task}
                index={i}
                event={task.event_id && task.event_id !== GENERAL_EVENT_ID ? eventById.get(task.event_id) : null}
                canManage={isMgr}
                onToggle={() => toggleCompleteMutation.mutate(task)}
                onEdit={() => { setEditing(task); setShowDialog(true); }}
                onDelete={() => {
                  if (window.confirm(`Delete task "${task.task_name}"?`)) deleteMutation.mutate(task.id);
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit dialog */}
      <TaskDialog
        open={showDialog}
        onOpenChange={(o) => { setShowDialog(o); if (!o) setEditing(null); }}
        task={editing}
        events={events}
        staffUsers={staffUsers}
        onSubmit={(data) => upsertMutation.mutate({ id: editing?.id || null, data })}
        submitting={upsertMutation.isPending}
        currentUserEmail={user?.email}
      />
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────── */

function StatPill({ label, value, icon: Icon, color = "text-white/70", onClick }) {
  const Wrap = onClick ? "button" : "div";
  return (
    <Wrap
      onClick={onClick}
      className={`text-left bg-white/[0.03] border border-white/[0.06] rounded-xl p-3 ${onClick ? "hover:bg-white/[0.06] cursor-pointer transition" : ""}`}
    >
      <div className="flex items-center gap-2 mb-1">
        <Icon className={`w-4 h-4 ${color}`} />
        <span className="text-white/50 text-[11px] uppercase tracking-wider">{label}</span>
      </div>
      <div className="text-white text-2xl font-bold">{value}</div>
    </Wrap>
  );
}

function TaskRow({ task, index, event, canManage, onToggle, onEdit, onDelete }) {
  const prio = PRIORITIES.find((p) => p.value === task.priority);
  const overdue = task.due_time && isPast(new Date(task.due_time)) && !task.is_completed;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.015, 0.3) }}
    >
      <Card className={`p-3 transition-all ${
        task.is_completed
          ? "bg-emerald-900/10 border-emerald-700/30 opacity-70"
          : overdue
          ? "bg-rose-900/10 border-rose-700/30"
          : "bg-white/[0.03] border-white/[0.07] hover:border-[#3210FC]/40"
      }`}>
        <div className="flex items-start gap-3">
          <button onClick={onToggle} className="mt-0.5 shrink-0" aria-label="Toggle complete">
            {task.is_completed
              ? <CheckSquare className="w-5 h-5 text-emerald-400" />
              : <Square className="w-5 h-5 text-[#727CFF]" />}
          </button>

          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div className="min-w-0 flex-1">
                <h3 className={`font-semibold text-sm leading-tight ${task.is_completed ? "text-white/40 line-through" : "text-white"}`}>
                  {task.task_name}
                </h3>
                {task.notes && <p className="text-white/50 text-xs mt-1 line-clamp-2">{task.notes}</p>}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {prio && <Badge className={`border text-[10px] ${prio.color}`}>{prio.label}</Badge>}
                {task.task_category && <Badge className="bg-white/[0.06] text-white/70 border-white/[0.08] text-[10px] capitalize">{task.task_category}</Badge>}
              </div>
            </div>

            <div className="flex items-center gap-3 mt-2 flex-wrap text-[11px]">
              {task.assigned_volunteer_name ? (
                <span className="flex items-center gap-1 bg-white/[0.05] border border-white/[0.06] rounded px-2 py-0.5 text-white/80">
                  <User className="w-3 h-3 text-[#727CFF]" />
                  {task.assigned_volunteer_name}
                </span>
              ) : (
                <span className="text-white/30">Unassigned</span>
              )}
              {event && (
                <span className="flex items-center gap-1 text-cyan-300/80">
                  <Calendar className="w-3 h-3" />
                  {event.title}
                </span>
              )}
              {task.due_time && (
                <span className={`flex items-center gap-1 ${overdue ? "text-rose-300" : "text-white/50"}`}>
                  <Clock className="w-3 h-3" />
                  {format(new Date(task.due_time), "MMM d, h:mma")}
                  {overdue && " · overdue"}
                </span>
              )}
              {task.is_completed && task.completed_by && (
                <span className="text-emerald-300/80">✓ {task.completed_by}{task.completed_at ? ` · ${format(new Date(task.completed_at), "MMM d, h:mma")}` : ""}</span>
              )}
            </div>
          </div>

          {canManage && (
            <div className="flex items-center gap-1 shrink-0">
              <Button size="sm" variant="ghost" onClick={onEdit} className="text-white/60 hover:text-white h-7 w-7 p-0">
                <Edit className="w-3.5 h-3.5" />
              </Button>
              <Button size="sm" variant="ghost" onClick={onDelete} className="text-rose-400/80 hover:text-rose-300 h-7 w-7 p-0">
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          )}
        </div>
      </Card>
    </motion.div>
  );
}

function TaskDialog({ open, onOpenChange, task, events, staffUsers, onSubmit, submitting, currentUserEmail }) {
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [category, setCategory] = useState("general");
  const [priority, setPriority] = useState("medium");
  const [assignee, setAssignee] = useState("");
  const [eventId, setEventId] = useState(GENERAL_EVENT_ID);
  const [dueTime, setDueTime] = useState("");

  React.useEffect(() => {
    if (open) {
      setName(task?.task_name || "");
      setNotes(task?.notes || "");
      setCategory(task?.task_category || "general");
      setPriority(task?.priority || "medium");
      setAssignee(task?.assigned_volunteer_email || "");
      setEventId(task?.event_id || GENERAL_EVENT_ID);
      setDueTime(task?.due_time ? new Date(task.due_time).toISOString().slice(0, 16) : "");
    }
  }, [open, task]);

  const submit = () => {
    if (!name.trim()) { toast.error("Name is required"); return; }
    const u = staffUsers.find((x) => x.email === assignee);
    onSubmit({
      task_name: name.trim(),
      notes: notes.trim() || null,
      task_category: category,
      priority,
      assigned_volunteer_email: assignee || null,
      assigned_volunteer_name: u?.full_name || u?.email || null,
      event_id: eventId || GENERAL_EVENT_ID,
      due_time: dueTime ? new Date(dueTime).toISOString() : null,
      created_by: task?.created_by || currentUserEmail || null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#0f0a2e] border-white/[0.08] text-white max-w-lg">
        <DialogHeader><DialogTitle>{task ? "Edit task" : "New task"}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-white/60 text-xs uppercase tracking-wider">Name</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Set up bar at 6:30" className="bg-white/[0.04] border-white/[0.08] text-white" />
          </div>
          <div>
            <label className="text-white/60 text-xs uppercase tracking-wider">Notes</label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="bg-white/[0.04] border-white/[0.08] text-white" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-white/60 text-xs uppercase tracking-wider">Category</label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger className="bg-white/[0.04] border-white/[0.08] text-white"><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-white/60 text-xs uppercase tracking-wider">Priority</label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger className="bg-white/[0.04] border-white/[0.08] text-white"><SelectValue /></SelectTrigger>
                <SelectContent>{PRIORITIES.map((p) => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <label className="text-white/60 text-xs uppercase tracking-wider">Assign to</label>
            <Select value={assignee || "none"} onValueChange={(v) => setAssignee(v === "none" ? "" : v)}>
              <SelectTrigger className="bg-white/[0.04] border-white/[0.08] text-white"><SelectValue placeholder="Unassigned" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— Unassigned —</SelectItem>
                {staffUsers.map((u) => (
                  <SelectItem key={u.email} value={u.email}>
                    {u.full_name || u.email} <span className="text-white/40 text-xs">· {u.role}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-white/60 text-xs uppercase tracking-wider">Event</label>
              <Select value={eventId} onValueChange={setEventId}>
                <SelectTrigger className="bg-white/[0.04] border-white/[0.08] text-white"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={GENERAL_EVENT_ID}>General (no event)</SelectItem>
                  {events.map((ev) => (
                    <SelectItem key={ev.id} value={ev.id}>{ev.title}{ev.date ? ` · ${format(new Date(ev.date), "MMM d")}` : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-white/60 text-xs uppercase tracking-wider">Due (optional)</label>
              <Input type="datetime-local" value={dueTime} onChange={(e) => setDueTime(e.target.value)} className="bg-white/[0.04] border-white/[0.08] text-white" />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={submitting} className="bg-[#3210FC] hover:bg-[#3210FC]/90">
            {submitting ? "Saving…" : task ? "Save" : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

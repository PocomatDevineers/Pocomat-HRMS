"use client";

import { useState } from "react";
import { Plus, ListTodo, Calendar, User as UserIcon, AlertCircle, CheckCircle2, Loader2, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { TaskStatusBadge } from "@/components/tasks/TaskStatusBadge";
import { TaskPriorityBadge } from "@/components/tasks/TaskPriorityBadge";
import { canManageProjectMembers } from "@/lib/projectAccess";
import { formatDate } from "@/lib/dates";
import type { SessionUser } from "@/types/auth";
import type { MyProject, ProjectMember, Project } from "@/types/project";
import type { Task, TaskPriority, TaskStatus, CreateTaskPayload, UpdateTaskPayload } from "@/types/task";

interface Props {
  project: MyProject | Project;
  members: ProjectMember[];
  tasks: Task[];
  currentUser: SessionUser;
  loading?: boolean;
  onCreateTask: (payload: CreateTaskPayload) => Promise<void>;
  onUpdateTask: (taskId: string, updates: Partial<Task>) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
}

const MAX_TITLE = 200;
const MAX_DESC = 1000;

export function TaskAssignmentPanel({
  project,
  members,
  tasks,
  currentUser,
  loading = false,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
}: Props) {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [dueDate, setDueDate] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  
  const [actionPending, setActionPending] = useState(false);
  const [deletePending, setDeletePending] = useState<string | null>(null);

  const canManage = canManageProjectMembers(currentUser, project);

  function resetForm() {
    setTitle("");
    setDescription("");
    setAssigneeId("");
    setPriority("medium");
    setDueDate("");
    setErrors({});
    setEditingTask(null);
  }

  function openCreateDialog() {
    resetForm();
    setCreateDialogOpen(true);
  }

  function openEditDialog(task: Task) {
    setTitle(task.title);
    setDescription(task.description);
    setAssigneeId(task.assigned_to?.id || "");
    setPriority(task.priority);
    setDueDate(task.due_date || "");
    setErrors({});
    setEditingTask(task);
    setCreateDialogOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (actionPending) return;

    const next: Record<string, string> = {};
    if (!title.trim()) next.title = "Title is required.";
    else if (title.length > MAX_TITLE) next.title = `Title must be ${MAX_TITLE} characters or less.`;
    
    if (description.length > MAX_DESC) next.description = `Description must be ${MAX_DESC} characters or less.`;

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setActionPending(true);
    try {
      if (editingTask) {
        const updates: UpdateTaskPayload = {
          title: title.trim(),
          description: description.trim(),
          priority,
          due_date: dueDate || null,
        };
        
        // If assignee changed, we need to handle it in the payload
        // Note: UpdateTaskPayload might not have assignee_id field, check mock API
        await onUpdateTask(editingTask.id, updates);
      } else {
        // For create, assignee is required
        if (!assigneeId) {
          setErrors({ assignee: "Please select an assignee" });
          setActionPending(false);
          return;
        }
        
        await onCreateTask({
          title: title.trim(),
          description: description.trim(),
          project_id: project.id,
          assigned_to_id: assigneeId,
          priority,
          due_date: dueDate || undefined,
        });
      }
      setCreateDialogOpen(false);
      resetForm();
    } finally {
      setActionPending(false);
    }
  }

  async function handleDelete(task: Task) {
    if (!confirm(`Delete task "${task.title}"?`)) return;

    setDeletePending(task.id);
    try {
      await onDeleteTask(task.id);
    } finally {
      setDeletePending(null);
    }
  }

  async function handleQuickStatusChange(task: Task, newStatus: TaskStatus) {
    setActionPending(true);
    try {
      await onUpdateTask(task.id, { status: newStatus });
    } finally {
      setActionPending(false);
    }
  }

  // Group tasks by status
  const tasksByStatus = {
    todo: tasks.filter(t => t.status === "todo"),
    in_progress: tasks.filter(t => t.status === "in_progress"),
    blocked: tasks.filter(t => t.status === "blocked"),
    completed: tasks.filter(t => t.status === "completed"),
  };

  const totalTasks = tasks.length;
  const completedTasks = tasksByStatus.completed.length;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return (
    <Card className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ListTodo className="h-5 w-5 text-primary" />
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Project Tasks
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {completedTasks} of {totalTasks} completed ({completionRate}%)
            </p>
          </div>
        </div>

        {canManage && (
          <Button size="sm" onClick={openCreateDialog}>
            <Plus className="mr-2 h-4 w-4" />
            Create Task
          </Button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : tasks.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-muted/30 py-8 text-center">
          <ListTodo className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No tasks yet</p>
          {canManage && (
            <Button size="sm" variant="outline" className="mt-3" onClick={openCreateDialog}>
              <Plus className="mr-2 h-4 w-4" />
              Create First Task
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* To Do */}
          {tasksByStatus.todo.length > 0 && (
            <div>
              <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[10px]">
                  {tasksByStatus.todo.length}
                </span>
                To Do
              </h4>
              <div className="space-y-2">
                {tasksByStatus.todo.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    canManage={canManage}
                    isPending={deletePending === task.id}
                    onEdit={() => openEditDialog(task)}
                    onDelete={() => handleDelete(task)}
                    onStatusChange={(status) => handleQuickStatusChange(task, status)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* In Progress */}
          {tasksByStatus.in_progress.length > 0 && (
            <div>
              <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-[10px] text-primary">
                  {tasksByStatus.in_progress.length}
                </span>
                In Progress
              </h4>
              <div className="space-y-2">
                {tasksByStatus.in_progress.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    canManage={canManage}
                    isPending={deletePending === task.id}
                    onEdit={() => openEditDialog(task)}
                    onDelete={() => handleDelete(task)}
                    onStatusChange={(status) => handleQuickStatusChange(task, status)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Blocked */}
          {tasksByStatus.blocked.length > 0 && (
            <div>
              <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-destructive/10 text-[10px] text-destructive">
                  {tasksByStatus.blocked.length}
                </span>
                Blocked
              </h4>
              <div className="space-y-2">
                {tasksByStatus.blocked.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    canManage={canManage}
                    isPending={deletePending === task.id}
                    onEdit={() => openEditDialog(task)}
                    onDelete={() => handleDelete(task)}
                    onStatusChange={(status) => handleQuickStatusChange(task, status)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Completed */}
          {tasksByStatus.completed.length > 0 && (
            <div>
              <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-secondary text-[10px]">
                  {tasksByStatus.completed.length}
                </span>
                Completed
              </h4>
              <div className="space-y-2">
                {tasksByStatus.completed.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    canManage={canManage}
                    isPending={deletePending === task.id}
                    onEdit={() => openEditDialog(task)}
                    onDelete={() => handleDelete(task)}
                    onStatusChange={(status) => handleQuickStatusChange(task, status)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-h-[92dvh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingTask ? "Edit Task" : "Create New Task"}</DialogTitle>
            <DialogDescription>
              {editingTask
                ? "Update task details and assignment."
                : "Assign a new task to a team member with priority and due date."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="task-title">
                Title <span className="text-destructive">*</span>
              </Label>
              <Input
                id="task-title"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setErrors((prev) => ({ ...prev, title: "" }));
                }}
                placeholder="e.g., Implement user authentication"
                maxLength={MAX_TITLE}
                aria-invalid={Boolean(errors.title)}
              />
              {errors.title ? (
                <p className="text-xs text-destructive">{errors.title}</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {title.length}/{MAX_TITLE}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="task-description">Description</Label>
              <Textarea
                id="task-description"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setErrors((prev) => ({ ...prev, description: "" }));
                }}
                placeholder="Provide details about the task..."
                rows={4}
                maxLength={MAX_DESC}
                aria-invalid={Boolean(errors.description)}
              />
              {errors.description ? (
                <p className="text-xs text-destructive">{errors.description}</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {description.length}/{MAX_DESC}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="task-assignee">Assign To</Label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Select value={assigneeId} onValueChange={(value) => setAssigneeId(value ?? "")}>
                    <SelectTrigger id="task-assignee" className="pl-9">
                      <SelectValue placeholder="Unassigned" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Unassigned</SelectItem>
                      {members.map((member) => (
                        <SelectItem key={member.user.id} value={member.user.id}>
                          {member.user.first_name} {member.user.last_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="task-priority">Priority</Label>
                <div className="relative">
                  <AlertCircle className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Select value={priority} onValueChange={(v) => setPriority(v as TaskPriority)}>
                    <SelectTrigger id="task-priority" className="pl-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="task-due-date">Due Date</Label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="task-due-date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateDialogOpen(false)}
                disabled={actionPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={actionPending}>
                {actionPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {editingTask ? "Updating..." : "Creating..."}
                  </>
                ) : (
                  <>{editingTask ? "Update Task" : "Create Task"}</>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

interface TaskCardProps {
  task: Task;
  canManage: boolean;
  isPending: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onStatusChange: (status: TaskStatus) => void;
}

function TaskCard({ task, canManage, isPending, onEdit, onDelete, onStatusChange }: TaskCardProps) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <h5 className="text-sm font-medium text-foreground">{task.title}</h5>
            <TaskStatusBadge status={task.status} className="text-xs" />
            <TaskPriorityBadge priority={task.priority} className="text-xs" />
          </div>
          
          {task.description && (
            <p className="mb-2 text-xs text-muted-foreground line-clamp-2">{task.description}</p>
          )}

          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            {task.assigned_to && (
              <span className="flex items-center gap-1">
                <UserIcon className="h-3 w-3" />
                {task.assigned_to.first_name} {task.assigned_to.last_name}
              </span>
            )}
            {task.due_date && (
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Due {formatDate(task.due_date, "MMM d")}
              </span>
            )}
            {task.progress > 0 && task.status !== "completed" && (
              <span className="flex items-center gap-1">
                <CheckCircle2 className="h-3 w-3" />
                {task.progress}%
              </span>
            )}
          </div>
        </div>

        {canManage && (
          <div className="flex shrink-0 gap-1">
            <Button variant="ghost" size="sm" onClick={onEdit} disabled={isPending}>
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="sm" onClick={onDelete} disabled={isPending}>
              {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import { Suspense, useState } from "react";
import { PageHeader } from "@/components/shared/pageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { useMyTasks } from "@/hooks/useMyTasks";
import { TaskStatusBadge } from "@/components/tasks/TaskStatusBadge";
import { TaskPriorityBadge } from "@/components/tasks/TaskPriorityBadge";
import { ProjectProgress } from "@/components/projects/ProjectProgress";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckSquare, Loader2, Calendar, AlertCircle } from "lucide-react";
import { format, isPast } from "date-fns";
import Link from "next/link";
import type { TaskStatus, TaskPriority } from "@/types/task";

function TasksContent() {
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "">("");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "">("");
  const { data, loading, error } = useMyTasks({
    status: statusFilter || undefined,
    priority: priorityFilter || undefined,
    ordering: "-due_date",
  });

  if (error) {
    return <ErrorState error={error} message="Failed to load tasks" />;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!data || data.results.length === 0) {
    return (
      <EmptyState
        icon={CheckSquare}
        message="No tasks found"
        description={
          statusFilter || priorityFilter
            ? "No tasks match your current filters."
            : "You don't have any tasks assigned yet."
        }
      />
    );
  }

  const tasks = data.results;

  return (
    <div className="space-y-4">
      {tasks.map((task) => {
        const isOverdue = task.due_date && task.status !== "completed" && isPast(new Date(task.due_date));

        return (
          <Link key={task.id} href={`/employee/tasks/${task.id}`}>
            <Card className="group transition-all hover:shadow-md hover:border-primary/50">
              <div className="p-5">
                {/* Header */}
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-semibold tracking-tight text-foreground group-hover:text-primary transition-colors line-clamp-1">
                      {task.title}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{task.description}</p>
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <TaskStatusBadge status={task.status} />
                    <TaskPriorityBadge priority={task.priority} />
                  </div>
                </div>

                {/* Progress */}
                {task.status !== "todo" && (
                  <div className="mb-4">
                    <ProjectProgress percentage={task.progress} showPercentage />
                  </div>
                )}

                {/* Meta Info */}
                <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                  {/* Project */}
                  <div className="flex items-center gap-1.5">
                    <Badge variant="secondary" className="text-xs">
                      {task.project.name}
                    </Badge>
                  </div>

                  {/* Due Date */}
                  {task.due_date && (
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-4 w-4" />
                      <span className={isOverdue ? "font-medium text-destructive" : ""}>
                        Due {format(new Date(task.due_date), "MMM d, yyyy")}
                      </span>
                      {isOverdue && <AlertCircle className="h-4 w-4 text-destructive" />}
                    </div>
                  )}

                  {/* Estimated Hours */}
                  {task.estimated_hours && (
                    <div className="flex items-center gap-1.5">
                      <span>Est. {task.estimated_hours}h</span>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}

export default function EmployeeTasksPage() {
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "">("");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "">("");

  const statuses: Array<{ value: TaskStatus | ""; label: string }> = [
    { value: "", label: "All Statuses" },
    { value: "todo", label: "To Do" },
    { value: "in_progress", label: "In Progress" },
    { value: "completed", label: "Completed" },
    { value: "blocked", label: "Blocked" },
  ];

  const priorities: Array<{ value: TaskPriority | ""; label: string }> = [
    { value: "", label: "All Priorities" },
    { value: "low", label: "Low" },
    { value: "medium", label: "Medium" },
    { value: "high", label: "High" },
    { value: "urgent", label: "Urgent" },
  ];

  return (
    <div className="p-4 sm:p-6 md:p-8">
      <PageHeader
        title="My Tasks"
        description="Tasks assigned to you across all projects"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as TaskStatus | "")}
              className="rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {statuses.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | "")}
              className="rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {priorities.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {/* Mock Data Warning */}
      <div className="mb-6 rounded-lg border border-warning/50 bg-warning/5 p-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 text-warning" />
          <div className="text-sm">
            <p className="font-medium text-warning-foreground">Mock Data Only</p>
            <p className="mt-1 text-muted-foreground">
              Task management backend is not yet implemented. All task data is stored locally in your browser.
            </p>
          </div>
        </div>
      </div>

      <Suspense
        fallback={
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        }
      >
        <TasksContent />
      </Suspense>
    </div>
  );
}

"use client";

import { use, Suspense, useState } from "react";
import { useTaskById } from "@/hooks/useTaskById";
import { PageHeader } from "@/components/shared/pageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { TaskStatusBadge } from "@/components/tasks/TaskStatusBadge";
import { TaskPriorityBadge } from "@/components/tasks/TaskPriorityBadge";
import { ProjectProgress } from "@/components/projects/ProjectProgress";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar, User, Loader2, ArrowLeft, Clock, FileText } from "lucide-react";
import { format, isPast } from "date-fns";
import Link from "next/link";
import { taskService } from "@/services/taskService";
import { toast } from "sonner";

function TaskDetailsContent({ id }: { id: string }) {
  const { data: task, loading, error, reload } = useTaskById(id);
  const [updating, setUpdating] = useState(false);

  if (error) {
    return <ErrorState error={error} message="Failed to load task details" />;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!task) {
    return <EmptyState message="Task not found" description="The task you're looking for doesn't exist." />;
  }

  const isOverdue = task.due_date && task.status !== "completed" && isPast(new Date(task.due_date));

  const handleStatusChange = async (newStatus: typeof task.status) => {
    setUpdating(true);
    try {
      await taskService.updateTask(task.id, { status: newStatus });
      toast.success("Task status updated");
      reload();
    } catch (err) {
      toast.error("Failed to update status");
    } finally {
      setUpdating(false);
    }
  };

  const handleProgressUpdate = async (newProgress: number) => {
    setUpdating(true);
    try {
      await taskService.updateTask(task.id, { progress: newProgress });
      toast.success("Progress updated");
      reload();
    } catch (err) {
      toast.error("Failed to update progress");
    } finally {
      setUpdating(false);
    }
  };

  return (
    <>
      <PageHeader
        title={task.title}
        description={task.description}
        breadcrumb={
          <Link
            href="/employee/tasks"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to My Tasks
          </Link>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <TaskPriorityBadge priority={task.priority} />
            <TaskStatusBadge status={task.status} />
          </div>
        }
      />

      <div className="space-y-6">
        {/* Quick Actions */}
        {task.status !== "completed" && (
          <Card className="p-5">
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Quick Actions
            </h3>
            <div className="flex flex-wrap gap-2">
              {task.status === "todo" && (
                <Button
                  onClick={() => handleStatusChange("in_progress")}
                  disabled={updating}
                  size="sm"
                >
                  Start Task
                </Button>
              )}
              {task.status === "in_progress" && (
                <>
                  <Button
                    onClick={() => handleStatusChange("completed")}
                    disabled={updating}
                    size="sm"
                  >
                    Mark Complete
                  </Button>
                  <Button
                    onClick={() => handleStatusChange("blocked")}
                    disabled={updating}
                    variant="outline"
                    size="sm"
                  >
                    Mark Blocked
                  </Button>
                </>
              )}
              {task.status === "blocked" && (
                <Button
                  onClick={() => handleStatusChange("in_progress")}
                  disabled={updating}
                  size="sm"
                >
                  Unblock
                </Button>
              )}
            </div>
          </Card>
        )}

        {/* Progress Card */}
        {task.status !== "todo" && (
          <Card className="p-6">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Progress</h3>
            <ProjectProgress percentage={task.progress} />
            <div className="mt-4 flex flex-wrap gap-2">
              {[25, 50, 75, 100].map((val) => (
                <Button
                  key={val}
                  onClick={() => handleProgressUpdate(val)}
                  disabled={updating || task.status === "completed"}
                  variant="outline"
                  size="sm"
                >
                  {val}%
                </Button>
              ))}
            </div>
          </Card>
        )}

        {/* Task Details */}
        <Card className="p-6">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Details</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Project */}
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <FileText className="h-4 w-4" />
                <span>Project</span>
              </div>
              <Link
                href={`/employee/projects/${task.project.id}`}
                className="text-sm font-medium text-primary hover:underline"
              >
                {task.project.name}
              </Link>
            </div>

            {/* Assigned By */}
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <User className="h-4 w-4" />
                <span>Assigned By</span>
              </div>
              <p className="text-sm font-medium">
                {task.assigned_by.first_name} {task.assigned_by.last_name}
              </p>
            </div>

            {/* Assigned Date */}
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>Assigned Date</span>
              </div>
              <p className="text-sm font-medium">{format(new Date(task.assigned_date), "MMM d, yyyy")}</p>
            </div>

            {/* Due Date */}
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>Due Date</span>
              </div>
              <p className={`text-sm font-medium ${isOverdue ? "text-destructive" : ""}`}>
                {task.due_date ? format(new Date(task.due_date), "MMM d, yyyy") : "Not set"}
                {isOverdue && " (Overdue)"}
              </p>
            </div>

            {/* Estimated Hours */}
            {task.estimated_hours && (
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  <span>Estimated Time</span>
                </div>
                <p className="text-sm font-medium">{task.estimated_hours} hours</p>
              </div>
            )}

            {/* Actual Hours */}
            {task.actual_hours && (
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  <span>Actual Time</span>
                </div>
                <p className="text-sm font-medium">{task.actual_hours} hours</p>
              </div>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}

export default function EmployeeTaskDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="p-4 sm:p-6 md:p-8">
      <Suspense
        fallback={
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        }
      >
        <TaskDetailsWrapper params={params} />
      </Suspense>
    </div>
  );
}

function TaskDetailsWrapper({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <TaskDetailsContent id={id} />;
}

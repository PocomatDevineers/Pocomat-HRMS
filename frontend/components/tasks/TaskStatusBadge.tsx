// Task status badge component

import { Badge } from "@/components/ui/badge";
import type { TaskStatus } from "@/types/task";
import { CheckCircle2, Circle, Clock, XCircle } from "lucide-react";

interface TaskStatusBadgeProps {
  status: TaskStatus;
  className?: string;
  showIcon?: boolean;
}

const STATUS_CONFIG: Record<
  TaskStatus,
  { label: string; variant: "default" | "secondary" | "outline" | "destructive"; icon: typeof Circle }
> = {
  todo: { label: "To Do", variant: "secondary", icon: Circle },
  in_progress: { label: "In Progress", variant: "default", icon: Clock },
  completed: { label: "Completed", variant: "outline", icon: CheckCircle2 },
  blocked: { label: "Blocked", variant: "destructive", icon: XCircle },
};

export function TaskStatusBadge({ status, className, showIcon = true }: TaskStatusBadgeProps) {
  const config = STATUS_CONFIG[status];
  const Icon = config.icon;

  return (
    <Badge variant={config.variant} className={className}>
      {showIcon && <Icon className="mr-1 h-3 w-3" />}
      {config.label}
    </Badge>
  );
}

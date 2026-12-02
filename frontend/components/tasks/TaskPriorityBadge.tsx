// Task priority badge component

import { Badge } from "@/components/ui/badge";
import type { TaskPriority } from "@/types/task";
import { AlertTriangle, ArrowDown, ArrowUp, Flame } from "lucide-react";

interface TaskPriorityBadgeProps {
  priority: TaskPriority;
  className?: string;
  showIcon?: boolean;
}

const PRIORITY_CONFIG: Record<
  TaskPriority,
  { label: string; variant: "default" | "secondary" | "outline" | "destructive"; icon: typeof ArrowUp }
> = {
  low: { label: "Low", variant: "secondary", icon: ArrowDown },
  medium: { label: "Medium", variant: "outline", icon: AlertTriangle },
  high: { label: "High", variant: "default", icon: ArrowUp },
  urgent: { label: "Urgent", variant: "destructive", icon: Flame },
};

export function TaskPriorityBadge({ priority, className, showIcon = true }: TaskPriorityBadgeProps) {
  const config = PRIORITY_CONFIG[priority];
  const Icon = config.icon;

  return (
    <Badge variant={config.variant} className={className}>
      {showIcon && <Icon className="mr-1 h-3 w-3" />}
      {config.label}
    </Badge>
  );
}

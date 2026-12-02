// Goal status badge component

import { Badge } from "@/components/ui/badge";
import type { GoalStatus } from "@/types/goal";
import { FileEdit, Target, CheckCircle2, XCircle } from "lucide-react";

interface Props {
  status: GoalStatus;
}

const statusConfig: Record<
  GoalStatus,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: React.ElementType }
> = {
  draft: {
    label: "Draft",
    variant: "outline",
    icon: FileEdit,
  },
  active: {
    label: "Active",
    variant: "default",
    icon: Target,
  },
  completed: {
    label: "Completed",
    variant: "default",
    icon: CheckCircle2,
  },
  cancelled: {
    label: "Cancelled",
    variant: "destructive",
    icon: XCircle,
  },
};

export function GoalStatusBadge({ status }: Props) {
  const config = statusConfig[status];
  const Icon = config.icon;

  return (
    <Badge variant={config.variant} className="gap-1.5">
      <Icon className="h-3.5 w-3.5" />
      {config.label}
    </Badge>
  );
}

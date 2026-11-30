// Review status badge component

import { Badge } from "@/components/ui/badge";
import type { ReviewStatus } from "@/types/performance";
import { Clock, CheckCircle2, AlertCircle, FileEdit, Send } from "lucide-react";

interface Props {
  status: ReviewStatus;
}

const statusConfig: Record<
  ReviewStatus,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: React.ElementType }
> = {
  not_started: {
    label: "Not Started",
    variant: "outline",
    icon: Clock,
  },
  self_review_pending: {
    label: "Pending Self Review",
    variant: "secondary",
    icon: FileEdit,
  },
  self_review_submitted: {
    label: "Self Review Submitted",
    variant: "default",
    icon: Send,
  },
  manager_review_pending: {
    label: "Pending Manager Review",
    variant: "secondary",
    icon: AlertCircle,
  },
  completed: {
    label: "Completed",
    variant: "default",
    icon: CheckCircle2,
  },
};

export function ReviewStatusBadge({ status }: Props) {
  const config = statusConfig[status];
  const Icon = config.icon;

  return (
    <Badge variant={config.variant} className="gap-1.5">
      <Icon className="h-3.5 w-3.5" />
      {config.label}
    </Badge>
  );
}

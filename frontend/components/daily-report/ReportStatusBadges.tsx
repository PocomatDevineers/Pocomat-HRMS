import { AlertTriangle, CheckCircle2, Clock3, FileText } from "lucide-react";
import type { ReportStatus, ReviewStatus } from "@/types/dailyReport";

const base =
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap";

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  if (status === "submitted") {
    return (
      <span className={`${base} border-primary/20 bg-primary/10 text-primary`}>
        <CheckCircle2 className="h-3.5 w-3.5" />
        Submitted
      </span>
    );
  }
  return (
    <span className={`${base} border-border bg-muted text-muted-foreground`}>
      <FileText className="h-3.5 w-3.5" />
      Draft
    </span>
  );
}

export function ReviewStatusBadge({ status }: { status: ReviewStatus | null }) {
  if (status === "approved") {
    return (
      <span className={`${base} border-primary/20 bg-secondary text-primary`}>
        <CheckCircle2 className="h-3.5 w-3.5" />
        Approved
      </span>
    );
  }
  if (status === "needs_changes") {
    return (
      <span className={`${base} border-destructive/20 bg-destructive/10 text-destructive`}>
        <AlertTriangle className="h-3.5 w-3.5" />
        Needs changes
      </span>
    );
  }
  if (status === "pending") {
    return (
      <span className={`${base} border-amber-200 bg-amber-50 text-amber-700`}>
        <Clock3 className="h-3.5 w-3.5" />
        Pending review
      </span>
    );
  }
  return (
    <span className={`${base} border-border bg-background text-muted-foreground`}>
      Not reviewed
    </span>
  );
}

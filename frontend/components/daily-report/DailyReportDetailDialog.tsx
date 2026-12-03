"use client";

import {
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  Clock3,
  FileText,
  FolderKanban,
  ListTodo,
  Lock,
  Pencil,
  Send,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePolicy } from "@/hooks/usePolicy";
import {
  canEditDailyReport,
  canSubmitDailyReport,
  getReportLockReason,
} from "@/lib/dailyReportRules";
import { formatDate, formatDateTimeInTimezone } from "@/lib/dates";
import type { DailyReport } from "@/types/dailyReport";
import { ReportStatusBadge, ReviewStatusBadge } from "@/components/daily-report/ReportStatusBadges";

interface Props {
  report: DailyReport | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  showAuthor?: boolean;
  onEdit?: (report: DailyReport) => void;
  onSubmit?: (report: DailyReport) => void;
  onReview?: (report: DailyReport) => void;
}

function MetaRow({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{label}</p>
        <div className="mt-0.5 text-sm text-foreground">{children}</div>
      </div>
    </div>
  );
}

/** Read-only report detail with its full review history. */
export function DailyReportDetailDialog({
  report,
  open,
  onOpenChange,
  showAuthor = false,
  onEdit,
  onSubmit,
  onReview,
}: Props) {
  const { policy } = usePolicy();
  if (!report) return null;

  const cutoffDays = policy.daily_reports.edit_cutoff_days;
  const canEdit = Boolean(onEdit) && canEditDailyReport(report);
  const canSubmit = Boolean(onSubmit) && canSubmitDailyReport(report);
  const lockReason = onEdit ? getReportLockReason(report) : null;
  const canReview =
    report.status === "submitted" && report.reviewStatus !== "approved" && Boolean(onReview);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Daily report detail</DialogTitle>
          <DialogDescription>
            Submitted work summary and review history.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <ReportStatusBadge status={report.status} />
            <ReviewStatusBadge status={report.reviewStatus} />
            {lockReason && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                <Lock className="h-3.5 w-3.5" />
                {lockReason}
              </span>
            )}
            {report.reviewMandatory && report.status === "submitted" && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Review required
              </span>
            )}
          </div>

          {lockReason ? (
            <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              {report.reviewStatus === "approved"
                ? "This report has been approved and is read-only."
                : report.editDeadlineAt
                  ? `Edit window closed on ${formatDateTimeInTimezone(report.editDeadlineAt, policy.business_timezone)}.`
                  : `Reports are editable on the report date and for ${cutoffDays} ${cutoffDays === 1 ? "day" : "days"} after, and are read-only afterward.`}
            </div>
          ) : onEdit && report.isEditable && report.editDeadlineAt ? (
            <div className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              Editable until{" "}
              <span className="font-medium text-foreground">
                {formatDateTimeInTimezone(report.editDeadlineAt, policy.business_timezone)}
              </span>
              .
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <MetaRow icon={<CalendarDays className="h-4 w-4" />} label="Report date">
              {formatDate(report.reportDate)}
            </MetaRow>
            {showAuthor && (
              <MetaRow icon={<UserRound className="h-4 w-4" />} label="Employee">
                {report.author.fullName} · {report.author.employeeId}
              </MetaRow>
            )}
            <MetaRow icon={<FolderKanban className="h-4 w-4" />} label="Project">
              {report.project ? report.project.name : "No project linked"}
            </MetaRow>
            {report.task && (
              <MetaRow icon={<ListTodo className="h-4 w-4" />} label="Task">
                {report.task.title}
              </MetaRow>
            )}
            <MetaRow icon={<Clock3 className="h-4 w-4" />} label="Last updated">
              {formatDate(report.updatedAt, "MMM d, yyyy · h:mm a")}
            </MetaRow>
          </div>

          <div className="rounded-xl border border-border bg-muted/40 p-4">
            <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <FileText className="h-4 w-4 text-primary" />
              Work report
            </p>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
              {report.content}
            </p>
          </div>

          <div className="space-y-3">
            <p className="text-sm font-semibold text-foreground">
              Review history
              {report.reviews.length > 0 && (
                <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary">
                  {report.reviews.length}
                </span>
              )}
            </p>

            {report.reviews.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
                No reviews yet. {report.status === "draft" ? "This report is still a draft." : "It is awaiting a decision."}
              </div>
            ) : (
              <div className="space-y-2">
                {report.reviews.map((review) => (
                  <div
                    key={review.id}
                    className={`rounded-xl border p-3 ${
                      review.status === "approved"
                        ? "border-secondary bg-secondary/40"
                        : "border-destructive/20 bg-destructive/5"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        {review.status === "approved" ? (
                          <CheckCircle2 className="h-4 w-4 text-primary" />
                        ) : (
                          <CircleAlert className="h-4 w-4 text-destructive" />
                        )}
                        {review.status === "approved" ? "Approved" : "Needs changes"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {review.reviewer.fullName} · {formatDate(review.reviewedAt, "MMM d, h:mm a")}
                      </p>
                    </div>
                    {review.comment && (
                      <p className="mt-2 text-sm text-muted-foreground">&ldquo;{review.comment}&rdquo;</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {(canEdit || canSubmit || canReview) && (
          <DialogFooter>
            {canEdit && (
              <Button variant="outline" onClick={() => onEdit?.(report)}>
                <Pencil className="mr-2 h-4 w-4" />
                Edit
              </Button>
            )}
            {canSubmit && (
              <Button onClick={() => onSubmit?.(report)}>
                <Send className="mr-2 h-4 w-4" />
                {report.reviewStatus === "needs_changes" ? "Resubmit for review" : "Submit for review"}
              </Button>
            )}
            {canReview && (
              <Button onClick={() => onReview?.(report)}>
                <ShieldCheck className="mr-2 h-4 w-4" />
                Review report
              </Button>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

"use client";

import {
  CalendarDays,
  Eye,
  FolderKanban,
  ListTodo,
  Lock,
  Pencil,
  Send,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  reports: DailyReport[];
  showAuthor?: boolean;
  onView: (report: DailyReport) => void;
  onEdit?: (report: DailyReport) => void;
  onSubmit?: (report: DailyReport) => void;
  onReview?: (report: DailyReport) => void;
  className?: string;
}

function Actions({
  report,
  businessTimezone,
  onView,
  onEdit,
  onSubmit,
  onReview,
}: Omit<Props, "reports" | "showAuthor" | "className"> & {
  report: DailyReport;
  businessTimezone: string;
}) {
  const canEdit = Boolean(onEdit) && canEditDailyReport(report);
  const canSubmit = Boolean(onSubmit) && canSubmitDailyReport(report);
  const lockReason = onEdit ? getReportLockReason(report) : null;
  const deadlineLabel =
    onEdit && report.isEditable && report.editDeadlineAt
      ? `Editable until ${formatDateTimeInTimezone(report.editDeadlineAt, businessTimezone)}`
      : null;

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        {lockReason && (
          <span
            title={lockReason}
            className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
          >
            <Lock className="h-3 w-3" />
            Read-only
          </span>
        )}
        <Button variant="ghost" size="sm" onClick={() => onView(report)}>
          <Eye className="mr-1 h-3.5 w-3.5" />
          View
        </Button>
        {canEdit && (
          <Button variant="outline" size="sm" onClick={() => onEdit?.(report)}>
            <Pencil className="mr-1 h-3.5 w-3.5" />
            Edit
          </Button>
        )}
        {canSubmit && (
          <Button size="sm" onClick={() => onSubmit?.(report)}>
            <Send className="mr-1 h-3.5 w-3.5" />
            {report.reviewStatus === "needs_changes" ? "Resubmit" : "Submit"}
          </Button>
        )}
        {onReview && report.status === "submitted" && report.reviewStatus !== "approved" && (
          <Button size="sm" onClick={() => onReview(report)}>
            <ShieldCheck className="mr-1 h-3.5 w-3.5" />
            Review
          </Button>
        )}
      </div>
      {deadlineLabel ? (
        <span className="text-[11px] text-muted-foreground">{deadlineLabel}</span>
      ) : null}
    </div>
  );
}

function AuthorCell({ report }: { report: DailyReport }) {
  const initials = report.author.fullName
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-bold text-primary">
        {initials}
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">{report.author.fullName}</p>
        <p className="truncate text-xs text-muted-foreground">{report.author.employeeId}</p>
      </div>
    </div>
  );
}

export function DailyReportTable({
  reports,
  showAuthor = false,
  onView,
  onEdit,
  onSubmit,
  onReview,
  className = "",
}: Props) {
  const { policy } = usePolicy();

  return (
    <>
      {/* Desktop table */}
      <div className={`hidden overflow-hidden rounded-xl border border-border bg-card shadow-sm md:block ${className}`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-190 text-sm">
            <thead className="bg-muted/60">
              <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3">Report date</th>
                {showAuthor && <th className="px-4 py-3">Employee</th>}
                <th className="px-4 py-3">Summary</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Review</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {reports.map((report) => (
                <tr key={report.id} className="transition-colors hover:bg-muted/30">
                  <td className="whitespace-nowrap px-4 py-3">
                    <div className="flex items-center gap-2 font-medium text-foreground">
                      <CalendarDays className="h-4 w-4 text-primary" />
                      {formatDate(report.reportDate)}
                    </div>
                    {report.submittedAt && (
                      <p className="mt-0.5 pl-6 text-[11px] text-muted-foreground">
                        Submitted {formatDate(report.submittedAt, "MMM d, h:mm a")}
                      </p>
                    )}
                  </td>
                  {showAuthor && (
                    <td className="px-4 py-3">
                      <AuthorCell report={report} />
                    </td>
                  )}
                  <td className="max-w-70 px-4 py-3">
                    <p className="line-clamp-2 text-foreground">{report.content}</p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {report.project && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                          <FolderKanban className="h-3 w-3" />
                          {report.project.name}
                        </span>
                      )}
                      {report.task && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-1.5 py-0.5 text-[11px] font-medium text-primary">
                          <ListTodo className="h-3 w-3" />
                          {report.task.title}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <ReportStatusBadge status={report.status} />
                  </td>
                  <td className="px-4 py-3">
                    <ReviewStatusBadge status={report.reviewStatus} />
                  </td>
                  <td className="px-4 py-3">
                    <Actions
                      report={report}
                      businessTimezone={policy.business_timezone}
                      onView={onView}
                      onEdit={onEdit}
                      onSubmit={onSubmit}
                      onReview={onReview}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile cards */}
      <div className={`space-y-3 md:hidden ${className}`}>
        {reports.map((report) => (
          <Card key={report.id} className="border-border/80 shadow-sm">
            <CardContent className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                    <CalendarDays className="h-4 w-4 text-primary" />
                    {formatDate(report.reportDate)}
                  </p>
                  {showAuthor && (
                    <div className="mt-2">
                      <AuthorCell report={report} />
                    </div>
                  )}
                </div>
                <ReportStatusBadge status={report.status} />
              </div>

              <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                {report.content}
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <ReviewStatusBadge status={report.reviewStatus} />
                {report.project && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-muted px-2 py-1 text-[11px] font-medium text-muted-foreground">
                    <FolderKanban className="h-3 w-3" />
                    {report.project.name}
                  </span>
                )}
                {report.task && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-1 text-[11px] font-medium text-primary">
                    <ListTodo className="h-3 w-3" />
                    {report.task.title}
                  </span>
                )}
              </div>

              <div className="border-t border-border pt-3">
                <Actions
                  report={report}
                  businessTimezone={policy.business_timezone}
                  onView={onView}
                  onEdit={onEdit}
                  onSubmit={onSubmit}
                  onReview={onReview}
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}

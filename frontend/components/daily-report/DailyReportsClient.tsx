"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, ClipboardList, Clock, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DataPagination } from "@/components/shared/DataPagination";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { DailyReportDetailDialog } from "@/components/daily-report/DailyReportDetailDialog";
import { DailyReportFilters } from "@/components/daily-report/DailyReportFilters";
import { DailyReportForm } from "@/components/daily-report/DailyReportForm";
import { DailyReportHeader } from "@/components/daily-report/DailyReportHeader";
import {
  DailyReportStatsCards,
  statsFromReports,
} from "@/components/daily-report/DailyReportStatsCards";
import { DailyReportTable } from "@/components/daily-report/DailyReportTable";
import { ReportReviewDialog } from "@/components/daily-report/ReportReviewDialog";
import { useDailyReports, useReportProjects, useReportTasks, type ReportListKind } from "@/hooks/useDailyReports";
import { usePolicy } from "@/hooks/usePolicy";
import { isMockMode } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errorHelpers";
import { CLIENT_POLICY } from "@/lib/policy";
import { dailyReportService } from "@/services/dailyReportService";
import { notificationService } from "@/services/notificationService";
import type {
  CreateReportPayload,
  CreateReviewPayload,
  DailyReport,
  ReportListParams,
  ReportUser,
} from "@/types/dailyReport";
import type { NotificationItem } from "@/types/notification";

interface Props {
  variant: "employee" | "admin";
  currentUser: ReportUser;
}

const defaultFilters: ReportListParams = { page: 1, pageSize: 20 };

/** Shared report workspace used by both the employee and admin pages. */
export function DailyReportsClient({ variant, currentUser }: Props) {
  const { policy } = usePolicy();
  const isEmployee = variant === "employee";
  const kind: ReportListKind = isEmployee ? "mine" : "team";

  const [filters, setFilters] = useState<ReportListParams>(defaultFilters);
  const [selected, setSelected] = useState<DailyReport | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DailyReport | null>(null);
  const [reviewing, setReviewing] = useState<DailyReport | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [actionPending, setActionPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reminders, setReminders] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (!isEmployee || isMockMode() || !currentUser.id) return;
    let active = true;
    notificationService
      .getNotifications({ type: "report_reminder", is_read: false, page_size: 3 })
      .then((res) => {
        if (active) setReminders(res.results);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isEmployee, currentUser.id]);

  async function dismissReminder(id: string) {
    setReminders((prev) => prev.filter((r) => r.id !== id));
    try {
      await notificationService.markAsRead(id);
    } catch {
      /* ignore */
    }
  }

  const { data, loading, error, reload } = useDailyReports(kind, filters, currentUser.id);
  const projectsState = useReportProjects();
  const tasksState = useReportTasks(); // MOCK ONLY
  const reports = data?.results ?? [];
  const stats = statsFromReports(reports);

  function changeFilters(next: ReportListParams) {
    setFilters({ ...next, page: 1 });
  }

  function resetFilters() {
    setFilters(defaultFilters);
  }

  function openCreate() {
    setEditing(null);
    setActionError(null);
    setFormOpen(true);
  }

  function openEdit(report: DailyReport) {
    setSelected(null);
    setDetailOpen(false);
    setEditing(report);
    setActionError(null);
    setFormOpen(true);
  }

  function openReview(report: DailyReport) {
    setSelected(null);
    setDetailOpen(false);
    setReviewing(report);
    setReviewOpen(true);
  }

  function viewReport(report: DailyReport) {
    setSelected(report);
    setDetailOpen(true);
  }

  async function runAction(action: () => Promise<unknown>, successMessage: string) {
    setActionPending(true);
    setActionError(null);
    try {
      await action();
      setNotice(successMessage);
      reload();
      return true;
    } catch (err) {
      setActionError(getErrorMessage(err));
      return false;
    } finally {
      setActionPending(false);
    }
  }

  async function handleCreate(values: CreateReportPayload) {
    const ok = await runAction(
      () => dailyReportService.createReport(values, currentUser),
      values.status === "submitted" ? "Report submitted for review." : "Draft saved.",
    );
    if (ok) setFormOpen(false);
  }

  async function handleUpdate(values: CreateReportPayload) {
    if (!editing) return;
    const ok = await runAction(
      () =>
        dailyReportService.updateReport(editing.id, {
          content: values.content,
          projectId: values.projectId,
        }),
      "Report updated.",
    );
    if (ok) {
      setFormOpen(false);
      setEditing(null);
    }
  }

  async function handleSubmit(report: DailyReport) {
    const ok = await runAction(
      () => dailyReportService.submitReport(report.id),
      "Report submitted for review.",
    );
    if (ok) setDetailOpen(false);
  }

  async function handleReview(id: string, payload: CreateReviewPayload) {
    setActionPending(true);
    setActionError(null);
    try {
      await dailyReportService.reviewReport(id, payload, currentUser);
      setNotice(
        payload.status === "approved" ? "Report approved." : "Change request sent to the author.",
      );
      reload();
    } catch (err) {
      const msg = getErrorMessage(err);
      setActionError(msg);
      throw new Error(msg);
    } finally {
      setActionPending(false);
    }
  }

  return (
    <div className="p-4 sm:p-6 md:p-8">
      <DailyReportHeader
        eyebrow={isEmployee ? "My workspace" : "Admin panel"}
        title={isEmployee ? "Daily Reports" : "Team Daily Reports"}
        description={
          isEmployee
            ? `Submit before ${CLIENT_POLICY.dailyReport.deadlineLabel} each working day. Reports remain editable on the report date and for ${policy.daily_reports.edit_cutoff_days} ${policy.daily_reports.edit_cutoff_days === 1 ? "day" : "days"} after.`
            : "Review submitted work, give feedback and keep the whole team aligned."
        }
        actions={
          isEmployee ? (
            <Button onClick={openCreate} className="bg-white text-primary hover:bg-white/90">
              <Plus className="mr-2 h-4 w-4" />
              New report
            </Button>
          ) : undefined
        }
      />

      {isEmployee &&
        reminders.map((reminder) => (
          <div
            key={reminder.id}
            className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-100"
            role="status"
          >
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{reminder.title}</p>
              <p className="text-xs opacity-90">{reminder.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismissReminder(reminder.id)}
              aria-label="Dismiss reminder"
              className="rounded p-0.5 hover:bg-amber-200/50 dark:hover:bg-amber-900/50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}

      {notice && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-primary/20 bg-secondary/70 px-4 py-3 text-sm font-medium text-primary">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="flex-1">{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notification">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {actionError && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <X className="h-4 w-4 shrink-0" />
          <span className="flex-1">{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} aria-label="Dismiss error">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {!loading && !error && <DailyReportStatsCards stats={stats} variant={variant} />}

      <div className="mt-5 grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start">
        <DailyReportFilters
          filters={filters}
          onChange={changeFilters}
          onReset={resetFilters}
          showPerson={!isEmployee}
        />

        <div className="min-w-0 space-y-4">
          {loading && (
            <div className="flex min-h-64 items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 text-sm text-muted-foreground">
              Loading reports...
            </div>
          )}

          {!loading && Boolean(error) && <ErrorState error={error} onRetry={reload} />}

          {!loading && !error && reports.length === 0 && (
            <EmptyState
              icon={ClipboardList}
              message={isEmployee ? "No reports yet" : "No reports to review"}
              description={
                isEmployee
                  ? "Create your first daily report to start tracking your work."
                  : "Try clearing the filters or check back after your team submits a report."
              }
              action={
                isEmployee ? (
                  <Button onClick={openCreate}>
                    <Plus className="mr-2 h-4 w-4" />
                    Create a report
                  </Button>
                ) : undefined
              }
            />
          )}

          {!loading && !error && reports.length > 0 && (
            <>
              <DailyReportTable
                reports={reports}
                showAuthor={!isEmployee}
                onView={viewReport}
                onEdit={isEmployee ? openEdit : undefined}
                onSubmit={isEmployee ? handleSubmit : undefined}
                onReview={!isEmployee ? openReview : undefined}
              />
              <DataPagination
                page={data?.page ?? filters.page ?? 1}
                pageSize={data?.pageSize ?? filters.pageSize ?? 20}
                count={data?.count ?? 0}
                onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
              />
            </>
          )}
        </div>
      </div>

      {/* Create / edit dialog */}
      <Dialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditing(null);
        }}
      >
        <DialogContent className="max-h-[92dvh] max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit daily report" : "New daily report"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Update the content or project for this report."
                : "Capture what you worked on and choose how to save it."}
            </DialogDescription>
          </DialogHeader>
          <DailyReportForm
            mode={editing ? "edit" : "create"}
            projects={projectsState.data ?? []}
            tasks={tasksState.data ?? []}
            defaultValues={
              editing
                ? {
                    reportDate: editing.reportDate,
                    content: editing.content,
                    projectId: editing.project?.id ?? null,
                    taskId: editing.task?.id ?? null, // MOCK ONLY
                    status: editing.status,
                  }
                : undefined
            }
            onSubmit={editing ? handleUpdate : handleCreate}
            onCancel={() => setFormOpen(false)}
            submitting={actionPending}
            error={actionError}
          />
        </DialogContent>
      </Dialog>

      <DailyReportDetailDialog
        report={selected}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        showAuthor={!isEmployee}
        onEdit={isEmployee ? openEdit : undefined}
        onSubmit={isEmployee ? handleSubmit : undefined}
        onReview={!isEmployee ? openReview : undefined}
      />

      <ReportReviewDialog
        report={reviewing}
        open={reviewOpen}
        onOpenChange={setReviewOpen}
        onSubmit={handleReview}
      />
    </div>
  );
}

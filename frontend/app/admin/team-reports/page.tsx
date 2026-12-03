"use client";

import { useState } from "react";
import { CheckCircle2, ClipboardList, ShieldCheck, X } from "lucide-react";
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
import { DailyReportHeader } from "@/components/daily-report/DailyReportHeader";
import {
  DailyReportStatsCards,
  statsFromReports,
} from "@/components/daily-report/DailyReportStatsCards";
import { DailyReportTable } from "@/components/daily-report/DailyReportTable";
import { ReportReviewDialog } from "@/components/daily-report/ReportReviewDialog";
import { useDailyReports } from "@/hooks/useDailyReports";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { getCurrentUser } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errorHelpers";
import { dailyReportService } from "@/services/dailyReportService";
import type {
  CreateReviewPayload,
  DailyReport,
  ReportListParams,
} from "@/types/dailyReport";

const defaultFilters: ReportListParams = { page: 1, pageSize: 20 };

export default function TeamReportsPage() {
  const currentUser = useCurrentUser() ?? getCurrentUser();
  const [filters, setFilters] = useState<ReportListParams>(defaultFilters);
  const [selected, setSelected] = useState<DailyReport | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [reviewing, setReviewing] = useState<DailyReport | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [actionPending, setActionPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { data, loading, error, reload } = useDailyReports("team", filters, currentUser.id);
  const reports = data?.results ?? [];
  const stats = statsFromReports(reports);

  function changeFilters(next: ReportListParams) {
    setFilters({ ...next, page: 1 });
  }

  function resetFilters() {
    setFilters(defaultFilters);
  }

  function viewReport(report: DailyReport) {
    setSelected(report);
    setDetailOpen(true);
  }

  function openReview(report: DailyReport) {
    setSelected(null);
    setDetailOpen(false);
    setReviewing(report);
    setReviewOpen(true);
  }

  async function handleReview(id: string, payload: CreateReviewPayload) {
    setActionPending(true);
    setActionError(null);
    try {
      await dailyReportService.reviewReport(id, payload, {
        id: currentUser.id,
        email: currentUser.email,
        employeeId: currentUser.employeeId,
        role: currentUser.role,
        firstName: currentUser.firstName ?? "",
        lastName: currentUser.lastName ?? "",
        fullName: currentUser.fullName,
      });
      setNotice(
        payload.status === "approved"
          ? "Report approved successfully."
          : "Change request sent to the author.",
      );
      reload();
      setReviewOpen(false);
      setReviewing(null);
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
        eyebrow="Management Panel"
        title="Team Daily Reports"
        description="Review submitted work reports from your team members, provide feedback and keep everyone aligned."
        actions={
          <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-secondary/40 px-3 py-1.5">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium text-primary">Review Queue</span>
          </div>
        }
      />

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

      {!loading && !error && <DailyReportStatsCards stats={stats} variant="admin" />}

      <div className="mt-5 grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start">
        <DailyReportFilters
          filters={filters}
          onChange={changeFilters}
          onReset={resetFilters}
          showPerson={true}
        />

        <div className="min-w-0 space-y-4">
          {loading && (
            <div className="flex min-h-64 items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 text-sm text-muted-foreground">
              Loading team reports...
            </div>
          )}

          {!loading && Boolean(error) && <ErrorState error={error} onRetry={reload} />}

          {!loading && !error && reports.length === 0 && (
            <EmptyState
              icon={ClipboardList}
              message="No reports to review"
              description="Try clearing the filters or check back after your team submits reports."
            />
          )}

          {!loading && !error && reports.length > 0 && (
            <>
              <DailyReportTable
                reports={reports}
                showAuthor={true}
                onView={viewReport}
                onReview={openReview}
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

      <DailyReportDetailDialog
        report={selected}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        showAuthor={true}
        onReview={openReview}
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

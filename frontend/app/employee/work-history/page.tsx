"use client";

import { useState } from "react";
import { History, FileText } from "lucide-react";
import { DataPagination } from "@/components/shared/DataPagination";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { DailyReportDetailDialog } from "@/components/daily-report/DailyReportDetailDialog";
import { DailyReportTable } from "@/components/daily-report/DailyReportTable";
import { WorkHistoryFilters } from "@/components/work-history/WorkHistoryFilters";
import { useDailyReports, useReportProjects, useReportTasks } from "@/hooks/useDailyReports";
import { getCurrentUser } from "@/lib/auth";
import type { DailyReport, ReportListParams } from "@/types/dailyReport";

const defaultFilters: ReportListParams = { page: 1, pageSize: 20, ordering: "-report_date" };

export default function WorkHistoryPage() {
  const currentUser = getCurrentUser();
  const [filters, setFilters] = useState<ReportListParams>(defaultFilters);
  const [selected, setSelected] = useState<DailyReport | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const { data, loading, error } = useDailyReports("mine", filters, currentUser.id);
  const projectsState = useReportProjects();
  const tasksState = useReportTasks(filters.project);

  const reports = data?.results ?? [];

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

  return (
    <div className="p-4 sm:p-6 md:p-8">
      {/* Header */}
      <div className="mb-6">
        <div className="mb-2 flex items-center gap-2 text-sm font-medium text-primary">
          <History className="h-4 w-4" />
          Work History
        </div>
        <h1 className="text-2xl font-bold text-foreground sm:text-3xl">Complete Work History</h1>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">
          Advanced search and filtering across all your work reports with project and task breakdown.
        </p>
      </div>

      {/* Layout */}
      <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start">
        <WorkHistoryFilters
          filters={filters}
          projects={projectsState.data ?? []}
          tasks={tasksState.data ?? []}
          onChange={changeFilters}
          onReset={resetFilters}
        />

        <div className="min-w-0 space-y-4">
          {loading && (
            <div className="flex min-h-64 items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 text-sm text-muted-foreground">
              Loading work history...
            </div>
          )}

          {!loading && Boolean(error) && <ErrorState error={error} />}

          {!loading && !error && reports.length === 0 && (
            <EmptyState
              icon={FileText}
              message="No reports found"
              description="Try adjusting your filters or check back after creating some reports."
            />
          )}

          {!loading && !error && reports.length > 0 && (
            <>
              <div className="rounded-xl border border-border bg-card p-3">
                <p className="text-sm text-muted-foreground">
                  Found <span className="font-semibold text-foreground">{data?.count ?? 0}</span> report
                  {(data?.count ?? 0) !== 1 ? "s" : ""}
                  {filters.project && (
                    <span>
                      {" "}
                      for project{" "}
                      <span className="font-medium text-foreground">
                        {projectsState.data?.find((p) => p.id === filters.project)?.name ?? ""}
                      </span>
                    </span>
                  )}
                  {filters.task && (
                    <span>
                      {" "}
                      • task{" "}
                      <span className="font-medium text-foreground">
                        {tasksState.data?.find((t) => t.id === filters.task)?.name ?? ""}
                      </span>
                    </span>
                  )}
                  {filters.dateFrom && filters.dateTo && (
                    <span>
                      {" "}
                      from <span className="font-medium text-foreground">{filters.dateFrom}</span> to{" "}
                      <span className="font-medium text-foreground">{filters.dateTo}</span>
                    </span>
                  )}
                </p>
              </div>

              <DailyReportTable reports={reports} showAuthor={false} onView={viewReport} />
              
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
        showAuthor={false}
      />
    </div>
  );
}

import { useCallback } from "react";
import { useAsync } from "@/hooks/useAsync";
import { dailyReportService } from "@/services/dailyReportService";
import type { PaginatedReports, ReportListParams } from "@/types/dailyReport";

export type ReportListKind = "mine" | "all" | "team";

/**
 * Fetch reports for the selected scope.
 * Primitive dependencies keep `useAsync` from re-fetching on every render.
 */
export function useDailyReports(
  kind: ReportListKind,
  params: ReportListParams = {},
  currentUserId?: string,
) {
  const {
    page,
    pageSize,
    status,
    reviewStatus,
    dateFrom,
    dateTo,
    person,
    project,
    task,
    ordering,
    search,
  } = params;

  const fetcher = useCallback(() => {
    const query: ReportListParams = {
      page,
      pageSize,
      status,
      reviewStatus,
      dateFrom,
      dateTo,
      person,
      project,
      task,
      ordering,
      search,
    };
    if (kind === "mine") return dailyReportService.getMyReports(query, currentUserId);
    if (kind === "team") return dailyReportService.getTeamReports(query, currentUserId);
    return dailyReportService.getAllReports(query);
  }, [
    kind,
    page,
    pageSize,
    status,
    reviewStatus,
    dateFrom,
    dateTo,
    person,
    project,
    task,
    ordering,
    search,
    currentUserId,
  ]);

  return useAsync<PaginatedReports>(fetcher);
}

export function useDailyReport(id: string) {
  const fetcher = useCallback(() => dailyReportService.getReport(id), [id]);
  return useAsync<Awaited<ReturnType<typeof dailyReportService.getReport>>>(fetcher, !id);
}

export function useReportProjects() {
  const fetcher = useCallback(() => dailyReportService.getProjects(), []);
  return useAsync<Awaited<ReturnType<typeof dailyReportService.getProjects>>>(fetcher);
}

/** MOCK ONLY: Fetch tasks for dropdown (backend doesn't support tasks yet) */
export function useReportTasks(projectId?: string) {
  const fetcher = useCallback(() => dailyReportService.getTasks(projectId), [projectId]);
  return useAsync<Awaited<ReturnType<typeof dailyReportService.getTasks>>>(fetcher);
}

// Reports API service
// Backend: reports/api/urls.py

import { api } from "@/lib/api";
import type {
  CreateReportPayload,
  DailyReport,
  PaginatedReports,
  ReportFilterParams,
  UpdateReportPayload,
} from "@/types/report";

// Build query params from the fields defined in ReportFilterParams
const toQuery = (params: ReportFilterParams = {}) => ({
  page: params.page,
  status: params.status,
  report_date: params.report_date,
  ordering: params.ordering,
});

export const reportService = {
  /**
   * GET /api/v1/me/reports
   * Get current employee's own reports
   */
  async getMyReports(filters?: ReportFilterParams): Promise<PaginatedReports> {
    return api<PaginatedReports>("/me/reports", { params: toQuery(filters) });
  },

  /**
   * GET /api/v1/reports/team
   * Get team reports (Manager/Admin only)
   */
  async getTeamReports(filters?: ReportFilterParams): Promise<PaginatedReports> {
    return api<PaginatedReports>("/reports/team", { params: toQuery(filters) });
  },

  /**
   * GET /api/v1/reports
   * List all reports (Admin only)
   */
  async getReports(filters?: ReportFilterParams): Promise<PaginatedReports> {
    return api<PaginatedReports>("/reports", { params: toQuery(filters) });
  },

  /**
   * GET /api/v1/reports/:id
   * Get single report details
   */
  async getReport(id: string): Promise<DailyReport> {
    return api<DailyReport>(`/reports/${id}`);
  },

  /**
   * POST /api/v1/reports
   * Create a new report
   */
  async createReport(payload: CreateReportPayload): Promise<DailyReport> {
    return api<DailyReport>("/reports", {
      method: "POST",
      body: payload,
    });
  },

  /**
   * PATCH /api/v1/reports/:id
   * Update report content/project
   */
  async updateReport(id: string, payload: UpdateReportPayload): Promise<DailyReport> {
    return api<DailyReport>(`/reports/${id}`, {
      method: "PATCH",
      body: payload,
    });
  },

  /**
   * POST /api/v1/reports/:id/submit
   * Submit draft report
   */
  async submitReport(id: string): Promise<DailyReport> {
    return api<DailyReport>(`/reports/${id}/submit`, {
      method: "POST",
    });
  },

  /**
   * POST /api/v1/reports/:id/review
   * Review report (Manager/Admin only)
   * TODO: confirm the body with the backend. The types suggest { status, comment }.
   */
  async reviewReport(
    id: string,
    payload: { approved: boolean; reviewer_notes?: string },
  ): Promise<DailyReport> {
    return api<DailyReport>(`/reports/${id}/review`, {
      method: "POST",
      body: payload,
    });
  },
};
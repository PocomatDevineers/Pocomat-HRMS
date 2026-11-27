// Frontend types for the Daily Reports module.
// These mirror `apps/reports/api/serializers.py` on the Django backend.

export type ReportStatus = "draft" | "submitted";
export type ReviewStatus = "pending" | "approved" | "needs_changes";

export interface ReportUser {
  id: string;
  email: string;
  employeeId: string;
  role: string;
  firstName: string;
  lastName: string;
  fullName: string;
}

export interface ReportProject {
  id: string;
  name: string;
  status: string;
}

export interface ReportReview {
  id: string;
  reportId: string;
  reviewer: ReportUser;
  status: "approved" | "needs_changes";
  comment: string;
  reviewedAt: string;
  createdAt: string;
}

export interface DailyReport {
  id: string;
  author: ReportUser;
  reportDate: string; // yyyy-MM-dd
  content: string;
  project: ReportProject | null;
  status: ReportStatus;
  submittedAt: string | null;
  reviewStatus: ReviewStatus | null;
  reviewMandatory: boolean;
  latestReview: ReportReview | null;
  reviews: ReportReview[];
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedReports {
  results: DailyReport[];
  count: number;
  page: number;
  pageSize: number;
}

export interface ReportListParams {
  page?: number;
  pageSize?: number;
  status?: ReportStatus | "";
  reviewStatus?: ReviewStatus | "";
  dateFrom?: string;
  dateTo?: string;
  person?: string;
  project?: string;
  ordering?: string;
  search?: string; // client-side only
}

export interface CreateReportPayload {
  reportDate: string;
  content: string;
  projectId?: string | null;
  status?: ReportStatus;
}

export interface UpdateReportPayload {
  content?: string;
  projectId?: string | null;
}

export interface CreateReviewPayload {
  status: "approved" | "needs_changes";
  comment?: string;
}

export interface ReportOption {
  id: string;
  name: string;
  status?: string;
}

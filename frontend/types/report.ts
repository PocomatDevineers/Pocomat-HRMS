// Mirrors backend: reports/api/serializers.py

export type ReportStatus = "draft" | "submitted"
export type ReviewStatus = "approved" | "needs_changes"
export type ComputedReviewStatus = "approved" | "needs_changes" | "pending" | null

export interface ReportUserSummary {
  id: string
  email: string
  employee_id: string
  role: string
  first_name: string
  last_name: string
}

export interface ReportProjectSummary {
  id: string
  name: string
  status: string
}

export interface ReportReview {
  id: string
  report_id: string
  reviewer: ReportUserSummary
  status: ReviewStatus
  comment: string
  reviewed_at: string
  created_at: string
}

/** Mirrors DailyReportSerializer — GET /api/me/reports or GET /api/reports */
export interface DailyReport {
  id: string
  author: ReportUserSummary
  report_date: string          // YYYY-MM-DD
  content: string
  project: ReportProjectSummary | null
  status: ReportStatus
  submitted_at: string | null
  review_status: ComputedReviewStatus
  review_mandatory: boolean
  latest_review: ReportReview | null
  reviews: ReportReview[]
  created_at: string
  updated_at: string
}

export interface PaginatedReports {
  count: number
  next: string | null
  previous: string | null
  results: DailyReport[]
}

/** POST /api/reports — DailyReportCreateRequestSerializer */
export interface CreateReportPayload {
  report_date: string
  content: string
  project_id?: string | null
  status?: ReportStatus
}

/** PATCH /api/reports/:id — DailyReportUpdateRequestSerializer */
export interface UpdateReportPayload {
  content?: string
  project_id?: string | null
}

export interface ReportFilterParams {
  status?: ReportStatus
  report_date?: string
  ordering?: string
  page?: number
}

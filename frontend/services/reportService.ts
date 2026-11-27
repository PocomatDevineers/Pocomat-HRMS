// Reports API service
// Backend: reports/api/urls.py
//   GET  /api/me/reports              → my reports (paginated)
//   GET  /api/reports                 → all reports (admin/approver)
//   POST /api/reports                 → create report
//   GET  /api/reports/:id             → get single report
//   PATCH /api/reports/:id            → update report
//   POST /api/reports/:id/submit      → submit report
//   POST /api/reports/:id/review      → review report (admin/approver)

import type {
  CreateReportPayload,
  DailyReport,
  PaginatedReports,
  ReportFilterParams,
  UpdateReportPayload,
} from "@/types/report"

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api"

function authHeaders(token: string): HeadersInit {
  return { "Content-Type": "application/json", Authorization: `Bearer ${token}` }
}

function buildQuery(params: Record<string, unknown>): string {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v))
  }
  const s = qs.toString()
  return s ? `?${s}` : ""
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body?.detail ?? body?.message ?? `HTTP ${res.status}`)
  }
  return res.json() as Promise<T>
}

/** GET /api/me/reports — employee's own reports */
export async function getMyReports(
  token: string,
  filters: ReportFilterParams = {},
): Promise<PaginatedReports> {
  const url = `${BASE_URL}/me/reports${buildQuery(filters as Record<string, unknown>)}`
  const res = await fetch(url, { headers: authHeaders(token) })
  return handleResponse<PaginatedReports>(res)
}

/** POST /api/reports — create a new report */
export async function createReport(
  token: string,
  payload: CreateReportPayload,
): Promise<DailyReport> {
  const res = await fetch(`${BASE_URL}/reports`, {
    method: "POST",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  })
  return handleResponse<DailyReport>(res)
}

/** PATCH /api/reports/:id — update content/project */
export async function updateReport(
  token: string,
  id: string,
  payload: UpdateReportPayload,
): Promise<DailyReport> {
  const res = await fetch(`${BASE_URL}/reports/${id}`, {
    method: "PATCH",
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  })
  return handleResponse<DailyReport>(res)
}

/** POST /api/reports/:id/submit — submit draft report */
export async function submitReport(token: string, id: string): Promise<DailyReport> {
  const res = await fetch(`${BASE_URL}/reports/${id}/submit`, {
    method: "POST",
    headers: authHeaders(token),
  })
  return handleResponse<DailyReport>(res)
}

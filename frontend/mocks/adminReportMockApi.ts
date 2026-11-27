// Mirrors GET /api/reports/team → TeamReportsListView → DailyReportSerializer
import type { DailyReport } from "@/types/report"

function makeUser(id: string, empId: string, first: string, last: string, role = "employee") {
  return { id, email: `${first.toLowerCase()}.${last.toLowerCase()}@pocomat.com`, employee_id: empId, role, first_name: first, last_name: last }
}

const admin = makeUser("a0000001", "EMP0000", "Mamata", "Thapa", "admin")

export const mockAdminReports: DailyReport[] = [
  {
    id: "r0001", author: makeUser("u0001", "EMP0023", "Sneha", "Gurung"),
    report_date: "2026-11-26",
    content: "Completed API integration for department module\nFinished connecting the department list endpoint to the frontend. Fixed CORS issues and tested all CRUD operations.",
    project: { id: "p1", name: "HRMS Project", status: "active" },
    status: "submitted", submitted_at: "2026-11-26T09:45:00Z",
    review_status: null, review_mandatory: true, latest_review: null, reviews: [],
    created_at: "2026-11-26T09:00:00Z", updated_at: "2026-11-26T09:45:00Z",
  },
  {
    id: "r0002", author: makeUser("u0002", "EMP0024", "Anish", "Raman"),
    report_date: "2026-11-26",
    content: "Fixed the cart discount issue\nDebugged and resolved a critical bug in the discount calculation logic. Added unit tests to prevent regression.",
    project: { id: "p1", name: "HRMS Project", status: "active" },
    status: "submitted", submitted_at: "2026-11-26T09:32:00Z",
    review_status: null, review_mandatory: true, latest_review: null, reviews: [],
    created_at: "2026-11-26T09:00:00Z", updated_at: "2026-11-26T09:32:00Z",
  },
  {
    id: "r0003", author: makeUser("u0003", "EMP0015", "Priya", "Shrestha"),
    report_date: "2026-11-26",
    content: "Updated employee data validation\nAdded server-side validation for employee onboarding forms. Coordinated with HR team on required fields.",
    project: null,
    status: "submitted", submitted_at: "2026-11-26T09:20:00Z",
    review_status: "pending", review_mandatory: true, latest_review: null, reviews: [],
    created_at: "2026-11-26T09:00:00Z", updated_at: "2026-11-26T09:20:00Z",
  },
  {
    id: "r0004", author: makeUser("u0004", "EMP0023", "Rohan", "Thapa"),
    report_date: "2026-11-26",
    content: "Prepared marketing report for this week\nCompiled weekly campaign performance metrics. Created presentation slides for the Friday review meeting.",
    project: { id: "p2", name: "Marketing Q4", status: "active" },
    status: "submitted", submitted_at: "2026-11-26T08:50:00Z",
    review_status: "approved", review_mandatory: true,
    latest_review: { id: "rv1", report_id: "r0004", reviewer: admin, status: "approved", comment: "Great work this week!", reviewed_at: "2026-11-26T10:00:00Z", created_at: "2026-11-26T10:00:00Z" },
    reviews: [],
    created_at: "2026-11-26T08:00:00Z", updated_at: "2026-11-26T10:00:00Z",
  },
  {
    id: "r0005", author: makeUser("u0005", "EMP0027", "Deeya", "Karki"),
    report_date: "2026-11-26",
    content: "Completed financial report summary\nGenerated monthly P&L statement. Cross-verified figures with accounting team. Submitted to management.",
    project: { id: "p3", name: "Finance Q4", status: "active" },
    status: "submitted", submitted_at: "2026-11-26T08:30:00Z",
    review_status: "approved", review_mandatory: true,
    latest_review: { id: "rv2", report_id: "r0005", reviewer: admin, status: "approved", comment: "Excellent report.", reviewed_at: "2026-11-26T09:30:00Z", created_at: "2026-11-26T09:30:00Z" },
    reviews: [],
    created_at: "2026-11-26T08:00:00Z", updated_at: "2026-11-26T09:30:00Z",
  },
  {
    id: "r0006", author: makeUser("u0006", "EMP0031", "Bikash", "Rai"),
    report_date: "2026-11-25",
    content: "SEO audit and keyword research\nConducted full site audit using Screaming Frog. Identified 23 broken links and 15 missing meta descriptions. Created action plan.",
    project: null,
    status: "submitted", submitted_at: "2026-11-25T10:00:00Z",
    review_status: "needs_changes", review_mandatory: true,
    latest_review: { id: "rv3", report_id: "r0006", reviewer: admin, status: "needs_changes", comment: "Please add the specific keyword rankings before and after changes.", reviewed_at: "2026-11-25T14:00:00Z", created_at: "2026-11-25T14:00:00Z" },
    reviews: [],
    created_at: "2026-11-25T09:00:00Z", updated_at: "2026-11-25T14:00:00Z",
  },
]

// Department mapping for display
export const EMPLOYEE_DEPARTMENTS: Record<string, { name: string; code: string; color: string }> = {
  "EMP0023": { name: "Development", code: "DEV", color: "text-blue-600 bg-blue-50 border-blue-200" },
  "EMP0024": { name: "Development", code: "DEV", color: "text-blue-600 bg-blue-50 border-blue-200" },
  "EMP0015": { name: "HR",          code: "HR",  color: "text-orange-600 bg-orange-50 border-orange-200" },
  "EMP0027": { name: "Finance",     code: "FIN", color: "text-teal-600 bg-teal-50 border-teal-200" },
  "EMP0031": { name: "Marketing",   code: "MKT", color: "text-emerald-600 bg-emerald-50 border-emerald-200" },
}

export const mockAdminReportsPage = {
  count: mockAdminReports.length,
  next: null,
  previous: null,
  results: mockAdminReports,
}

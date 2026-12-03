import { format, subDays } from "date-fns";
import type { DailyReport, ReportOption, ReportReview, ReportUser } from "@/types/dailyReport";

// Demo data used until the accounts/auth layer stores a real JWT.
// The shapes match the Django `DailyReportSerializer` exactly (camelCase here).

const day = (offset: number) => format(subDays(new Date(), offset), "yyyy-MM-dd");
const at = (offset: number, hour = 9) => {
  const d = subDays(new Date(), offset);
  d.setHours(hour, 30, 0, 0);
  return d.toISOString();
};

export const mockEmployee: ReportUser = {
  id: "10000000-0000-0000-0000-000000000001",
  email: "sneha.gurung@pocomat.com",
  employeeId: "EMP0001",
  role: "employee",
  firstName: "Sneha",
  lastName: "Gurung",
  fullName: "Sneha Gurung",
};

export const mockAdmin: ReportUser = {
  id: "00000000-0000-0000-0000-000000000001",
  email: "mamata@pocomat.com",
  employeeId: "EMP0000",
  role: "admin",
  firstName: "Mamata",
  lastName: "Thapa",
  fullName: "Mamata Thapa",
};

export const mockColleague: ReportUser = {
  id: "10000000-0000-0000-0000-000000000002",
  email: "anish.raman@pocomat.com",
  employeeId: "EMP0002",
  role: "employee",
  firstName: "Anish",
  lastName: "Raman",
  fullName: "Anish Raman",
};

export const mockProjects: ReportOption[] = [
  { id: "20000000-0000-0000-0000-000000000001", name: "Pocomat HRMS", status: "active" },
  { id: "20000000-0000-0000-0000-000000000002", name: "Client Portal", status: "active" },
  { id: "20000000-0000-0000-0000-000000000003", name: "Mobile App", status: "planning" },
];

const review = (
  id: string,
  reportId: string,
  reviewer: ReportUser,
  status: ReportReview["status"],
  comment: string,
  offset: number,
): ReportReview => ({
  id,
  reportId,
  reviewer,
  status,
  comment,
  reviewedAt: at(offset, 16),
  createdAt: at(offset, 16),
});

const hrms = mockProjects[0];
const portal = mockProjects[1];

// MOCK ONLY: Task references for reports (backend doesn't support this yet)
export const mockTasks: ReportOption[] = [
  { id: "50000000-0000-0000-0000-000000000001", name: "Setup authentication flow", status: "completed" },
  { id: "50000000-0000-0000-0000-000000000002", name: "Build daily reports UI", status: "in_progress" },
  { id: "50000000-0000-0000-0000-000000000003", name: "Implement review system", status: "completed" },
  { id: "50000000-0000-0000-0000-000000000004", name: "Create dashboard widgets", status: "in_progress" },
  { id: "50000000-0000-0000-0000-000000000005", name: "Add date-range filters", status: "completed" },
];

function makeReport(
  id: string,
  author: ReportUser,
  offset: number,
  content: string,
  project: ReportOption | null,
  task: ReportOption | null,
  status: DailyReport["status"],
  reviews: ReportReview[] = [],
): DailyReport {
  const reviewStatus = reviews.length
    ? reviews[0].status
    : status === "submitted"
      ? "pending"
      : null;

  const reportDate = day(offset);
  const deadline = new Date(`${reportDate}T23:59:59+05:45`);
  deadline.setDate(deadline.getDate() + 1);
  const isEditable = reviewStatus !== "approved" && offset <= 1;

  return {
    id,
    author,
    reportDate,
    content,
    project: project ? { id: project.id, name: project.name, status: project.status ?? "active" } : null,
    task: task ? { id: task.id, title: task.name, status: task.status ?? "active" } : null,
    status,
    submittedAt: status === "submitted" ? at(offset, 10) : null,
    reviewStatus,
    reviewMandatory: true,
    isEditable,
    editDeadlineAt: deadline.toISOString(),
    latestReview: reviews[0] ?? null,
    reviews,
    createdAt: at(offset, 9),
    updatedAt: reviews.length ? reviews[0].reviewedAt : at(offset, 10),
  };
}

const reportSix = "30000000-0000-0000-0000-000000000006";
const reportFive = "30000000-0000-0000-0000-000000000005";
const reportFour = "30000000-0000-0000-0000-000000000004";

export const mockDailyReports: DailyReport[] = [
  makeReport(
    reportSix,
    mockEmployee,
    0,
    "Finalized the daily reports API integration and polished the employee submission flow. Added status filters and reviewed edge cases for draft reports.",
    hrms,
    mockTasks[1], // Build daily reports UI
    "submitted",
  ),
  makeReport(
    reportFive,
    mockColleague,
    0,
    "Worked on the client portal dashboard widgets. Fixed the pagination offset issue and added empty states for the activity feed.",
    portal,
    mockTasks[3], // Create dashboard widgets
    "submitted",
    [
      review(
        "40000000-0000-0000-0000-000000000005",
        reportFive,
        mockAdmin,
        "approved",
        "Clear and detailed. Nice work!",
        0,
      ),
    ],
  ),
  makeReport(
    reportFour,
    mockEmployee,
    1,
    "Implemented review history timeline and connected the approve / needs-changes actions to the backend endpoint.",
    hrms,
    mockTasks[2], // Implement review system
    "submitted",
    [
      review(
        "40000000-0000-0000-0000-000000000004",
        reportFour,
        mockAdmin,
        "needs_changes",
        "Please add the project link in tomorrow's update.",
        1,
      ),
    ],
  ),
  makeReport(
    "30000000-0000-0000-0000-000000000003",
    mockAdmin,
    1,
    "Reviewed team reports, updated the reporting guidelines and synced with the design team on the final dashboard layout.",
    hrms,
    null,
    "submitted",
    [
      review(
        "40000000-0000-0000-0000-000000000003",
        "30000000-0000-0000-0000-000000000003",
        mockColleague,
        "approved",
        "Thanks for the update.",
        1,
      ),
    ],
  ),
  makeReport(
    "30000000-0000-0000-0000-000000000002",
    mockEmployee,
    2,
    "Built the shared filter component and wired date-range filtering for the report history page.",
    portal,
    mockTasks[4], // Add date-range filters
    "submitted",
    [
      review(
        "40000000-0000-0000-0000-000000000002",
        "30000000-0000-0000-0000-000000000002",
        mockAdmin,
        "approved",
        "Approved.",
        2,
      ),
    ],
  ),
  makeReport(
    "30000000-0000-0000-0000-000000000001",
    mockColleague,
    3,
    "Prepared the database indexes for report queries and verified the migration on a fresh database.",
    hrms,
    null,
    "submitted",
    [
      review(
        "40000000-0000-0000-0000-000000000001",
        "30000000-0000-0000-0000-000000000001",
        mockAdmin,
        "approved",
        "Looks good.",
        3,
      ),
    ],
  ),
  makeReport(
    "30000000-0000-0000-0000-000000000007",
    mockEmployee,
    4,
    "Draft notes for the upcoming release checklist and QA scenarios.",
    null,
    null,
    "draft",
  ),
  makeReport(
    "30000000-0000-0000-0000-000000000008",
    mockColleague,
    5,
    "Attended the sprint planning session and estimated the remaining reporting module tasks.",
    hrms,
    null,
    "submitted",
    [
      review(
        "40000000-0000-0000-0000-000000000006",
        "30000000-0000-0000-0000-000000000008",
        mockAdmin,
        "approved",
        "Estimates noted.",
        5,
      ),
    ],
  ),
];

/** In-memory store so demo mutations behave like the real API. */
let reportsStore: DailyReport[] = mockDailyReports.map((r) => ({ ...r }));

export function getMockReports(): DailyReport[] {
  return reportsStore.map((r) => ({ ...r }));
}

export function setMockReports(next: DailyReport[]): void {
  reportsStore = next.map((r) => ({ ...r }));
}

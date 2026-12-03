// Frontend API client for the Django `reports` app.
//
// Backend routes (mounted at /api/v1):
//   GET    /reports              GET    /reports/team
//   POST   /reports              GET    /reports/{id}
//   PATCH  /reports/{id}         POST   /reports/{id}/submit
//   POST   /reports/{id}/review  GET    /me/reports
//
// When no JWT is available yet (auth is still being wired) the module runs
// against an in-memory demo store so the UI remains fully usable.

import { ApiError, api } from "@/lib/api";
import { isMockMode } from "@/lib/auth";
import {
  getMockReports,
  mockAdmin,
  mockEmployee,
  mockProjects,
  mockTasks,
  setMockReports,
} from "@/mocks/dailyReportMockApi";
import type {
  CreateReportPayload,
  CreateReviewPayload,
  DailyReport,
  PaginatedReports,
  ReportListParams,
  ReportOption,
  ReportReview,
  ReportStatus,
  ReportUser,
  UpdateReportPayload,
} from "@/types/dailyReport";

/* ------------------------------- raw shapes ------------------------------- */

interface RawUser {
  id: string;
  email: string;
  employee_id: string;
  role: string;
  first_name: string;
  last_name: string;
}

interface RawProject {
  id: string;
  name: string;
  status: string;
}

interface RawReview {
  id: string;
  report_id: string;
  reviewer: RawUser;
  status: "approved" | "needs_changes";
  comment: string;
  reviewed_at: string;
  created_at: string;
}

interface RawReport {
  id: string;
  author: RawUser;
  report_date: string;
  content: string;
  project: RawProject | null;
  status: ReportStatus;
  submitted_at: string | null;
  review_status: "pending" | "approved" | "needs_changes" | null;
  review_mandatory: boolean;
  is_editable: boolean;
  edit_deadline_at: string;
  latest_review: RawReview | null;
  reviews: RawReview[];
  created_at: string;
  updated_at: string;
}

interface RawPage<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

/* -------------------------------- mappers -------------------------------- */

function mapUser(raw: RawUser): ReportUser {
  return {
    id: raw.id,
    email: raw.email,
    employeeId: raw.employee_id,
    role: raw.role,
    firstName: raw.first_name ?? "",
    lastName: raw.last_name ?? "",
    fullName:
      [raw.first_name, raw.last_name].filter(Boolean).join(" ") || raw.email,
  };
}

function mapReview(raw: RawReview): ReportReview {
  return {
    id: raw.id,
    reportId: raw.report_id,
    reviewer: mapUser(raw.reviewer),
    status: raw.status,
    comment: raw.comment ?? "",
    reviewedAt: raw.reviewed_at,
    createdAt: raw.created_at,
  };
}

function mapReport(raw: RawReport): DailyReport {
  const reviews = (raw.reviews ?? []).map(mapReview);
  return {
    id: raw.id,
    author: mapUser(raw.author),
    reportDate: raw.report_date,
    content: raw.content,
    project: raw.project
      ? { id: raw.project.id, name: raw.project.name, status: raw.project.status }
      : null,
    task: null, // MOCK ONLY: backend doesn't support this yet
    status: raw.status,
    submittedAt: raw.submitted_at,
    reviewStatus: raw.review_status,
    reviewMandatory: raw.review_mandatory,
    isEditable: Boolean(raw.is_editable),
    editDeadlineAt: raw.edit_deadline_at ?? "",
    latestReview: raw.latest_review ? mapReview(raw.latest_review) : null,
    reviews,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
  };
}

function toPage<T>(
  data: RawPage<T> | T[],
  map: (raw: T) => DailyReport,
  page: number,
  pageSize: number,
): PaginatedReports {
  const results = Array.isArray(data) ? data : data.results;
  const count = Array.isArray(data) ? data.length : data.count;
  return { results: results.map(map), count, page, pageSize };
}

function toQuery(params: ReportListParams = {}) {
  return {
    page: params.page,
    page_size: params.pageSize,
    status: params.status || undefined,
    review_status: params.reviewStatus || undefined,
    date_from: params.dateFrom,
    date_to: params.dateTo,
    person: params.person,
    project: params.project,
    ordering: params.ordering,
  };
}

const usingMock = () => isMockMode();

/* ------------------------------- mock helpers ----------------------------- */

function filterMock(reports: DailyReport[], params: ReportListParams): DailyReport[] {
  const q = params.search?.trim().toLowerCase() ?? "";
  const filtered = reports.filter((r) => {
    if (params.status && r.status !== params.status) return false;
    if (params.reviewStatus && r.reviewStatus !== params.reviewStatus) return false;
    if (params.dateFrom && r.reportDate < params.dateFrom) return false;
    if (params.dateTo && r.reportDate > params.dateTo) return false;
    if (params.person && r.author.id !== params.person) return false;
    if (params.project && r.project?.id !== params.project) return false;
    if (params.task && r.task?.id !== params.task) return false; // MOCK ONLY
    if (!q) return true;
    return (
      r.content.toLowerCase().includes(q) ||
      r.author.fullName.toLowerCase().includes(q) ||
      r.author.employeeId.toLowerCase().includes(q) ||
      (r.project?.name.toLowerCase().includes(q) ?? false) ||
      (r.task?.title.toLowerCase().includes(q) ?? false)
    );
  });

  const descending = params.ordering !== "report_date" && params.ordering !== "created_at";
  return [...filtered].sort((a, b) => {
    const byDate = a.reportDate.localeCompare(b.reportDate);
    if (byDate !== 0) return descending ? -byDate : byDate;
    const byCreated = a.createdAt.localeCompare(b.createdAt);
    return descending ? -byCreated : byCreated;
  });
}

function paginateMock(
  reports: DailyReport[],
  params: ReportListParams,
): PaginatedReports {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 20;
  return {
    results: reports.slice((page - 1) * pageSize, page * pageSize),
    count: reports.length,
    page,
    pageSize,
  };
}

function touch(report: DailyReport): DailyReport {
  return { ...report, updatedAt: new Date().toISOString() };
}

/* --------------------------------- service -------------------------------- */

export const dailyReportService = {
  /** Own reports — GET /me/reports (or GET /reports in demo mode). */
  async getMyReports(
    params: ReportListParams = {},
    currentUserId = mockEmployee.id,
  ): Promise<PaginatedReports> {
    if (usingMock()) {
      const mine = getMockReports().filter((r) => r.author.id === currentUserId);
      return paginateMock(filterMock(mine, params), params);
    }
    const data = await api<RawPage<RawReport> | RawReport[]>("/me/reports", {
      params: toQuery(params),
    });
    return toPage(data, mapReport, params.page ?? 1, params.pageSize ?? 20);
  },

  /** Scoped reports — GET /reports (admin sees all, manager sees their teams). */
  async getAllReports(params: ReportListParams = {}): Promise<PaginatedReports> {
    if (usingMock()) {
      return paginateMock(filterMock(getMockReports(), params), params);
    }
    const data = await api<RawPage<RawReport> | RawReport[]>("/reports", {
      params: toQuery(params),
    });
    return toPage(data, mapReport, params.page ?? 1, params.pageSize ?? 20);
  },

  /** Team queue — GET /reports/team (admin + department managers only). */
  async getTeamReports(
    params: ReportListParams = {},
    currentUserId = mockAdmin.id,
  ): Promise<PaginatedReports> {
    if (usingMock()) {
      const team = getMockReports().filter((r) => r.author.id !== currentUserId);
      return paginateMock(filterMock(team, params), params);
    }
    const data = await api<RawPage<RawReport> | RawReport[]>("/reports/team", {
      params: toQuery(params),
    });
    return toPage(data, mapReport, params.page ?? 1, params.pageSize ?? 20);
  },

  async getReport(id: string): Promise<DailyReport> {
    if (usingMock()) {
      const found = getMockReports().find((r) => r.id === id);
      if (!found) throw new ApiError(404, "Report not found.");
      return found;
    }
    return mapReport(await api<RawReport>(`/reports/${id}`));
  },

  async getProjects(): Promise<ReportOption[]> {
    if (usingMock()) return mockProjects;
    const data = await api<RawPage<RawProject> | RawProject[]>("/me/projects", {
      params: { page_size: 100 },
    });
    const rows = Array.isArray(data) ? data : data.results;
    return rows.map((p) => ({ id: p.id, name: p.name, status: p.status }));
  },

  /** MOCK ONLY: Get tasks for dropdown (backend doesn't support tasks yet) */
  async getTasks(projectId?: string): Promise<ReportOption[]> {
    if (usingMock()) {
      // In real implementation, this would filter tasks by project
      return mockTasks;
    }
    // Backend doesn't support tasks yet
    return [];
  },

  async createReport(payload: CreateReportPayload, author = mockEmployee): Promise<DailyReport> {
    if (usingMock()) {
      const reports = getMockReports();
      if (reports.some((r) => r.author.id === author.id && r.reportDate === payload.reportDate)) {
        throw new ApiError(409, "A report already exists for this date.");
      }
      if (!payload.content.trim()) {
        throw new ApiError(400, "Please describe your work before saving.");
      }
      const project = mockProjects.find((p) => p.id === payload.projectId) ?? null;
      const task = mockTasks.find((t) => t.id === payload.taskId) ?? null; // MOCK ONLY
      const status = payload.status ?? "draft";
      const now = new Date().toISOString();
      const deadline = new Date(`${payload.reportDate}T23:59:59+05:45`);
      deadline.setDate(deadline.getDate() + 1);
      const created: DailyReport = {
        id: `30000000-0000-0000-0000-${Date.now().toString().padStart(12, "0")}`,
        author,
        reportDate: payload.reportDate,
        content: payload.content.trim(),
        project: project
          ? { id: project.id, name: project.name, status: project.status ?? "active" }
          : null,
        task: task
          ? { id: task.id, title: task.name, status: task.status ?? "active" }
          : null, // MOCK ONLY
        status,
        submittedAt: status === "submitted" ? now : null,
        reviewStatus: status === "submitted" ? "pending" : null,
        reviewMandatory: true,
        isEditable: true,
        editDeadlineAt: deadline.toISOString(),
        latestReview: null,
        reviews: [],
        createdAt: now,
        updatedAt: now,
      };
      setMockReports([created, ...reports]);
      return created;
    }

    return mapReport(
      await api<RawReport>("/reports", {
        method: "POST",
        body: {
          report_date: payload.reportDate,
          content: payload.content,
          project_id: payload.projectId ?? null,
          // Backend doesn't support task_id yet
          status: payload.status ?? "draft",
        },
      }),
    );
  },

  async updateReport(id: string, payload: UpdateReportPayload): Promise<DailyReport> {
    if (usingMock()) {
      const reports = getMockReports();
      const index = reports.findIndex((r) => r.id === id);
      if (index < 0) throw new ApiError(404, "Report not found.");
      if (reports[index].reviewStatus === "approved") {
        throw new ApiError(409, "Approved reports cannot be edited.");
      }
      const current = reports[index];
      const project = mockProjects.find((p) => p.id === payload.projectId) ?? null;
      const task = mockTasks.find((t) => t.id === payload.taskId) ?? null; // MOCK ONLY
      const updated = touch({
        ...current,
        content: payload.content?.trim() || current.content,
        project: project
          ? { id: project.id, name: project.name, status: project.status ?? "active" }
          : null,
        task: task
          ? { id: task.id, title: task.name, status: task.status ?? "active" }
          : null, // MOCK ONLY
      });
      reports[index] = updated;
      setMockReports(reports);
      return updated;
    }

    return mapReport(
      await api<RawReport>(`/reports/${id}`, {
        method: "PATCH",
        body: {
          ...(payload.content !== undefined ? { content: payload.content } : {}),
          ...(payload.projectId !== undefined ? { project_id: payload.projectId } : {}),
          // Backend doesn't support task_id yet
        },
      }),
    );
  },

  async submitReport(id: string): Promise<DailyReport> {
    if (usingMock()) {
      const reports = getMockReports();
      const index = reports.findIndex((r) => r.id === id);
      if (index < 0) throw new ApiError(404, "Report not found.");
      if (reports[index].status === "submitted" && reports[index].reviewStatus === "pending") {
        throw new ApiError(409, "This report is already awaiting review.");
      }
      const submitted = touch({
        ...reports[index],
        status: "submitted",
        submittedAt: new Date().toISOString(),
        reviewStatus: "pending",
      });
      reports[index] = submitted;
      setMockReports(reports);
      return submitted;
    }

    return mapReport(await api<RawReport>(`/reports/${id}/submit`, { method: "POST" }));
  },

  async reviewReport(
    id: string,
    payload: CreateReviewPayload,
    reviewer = mockAdmin,
  ): Promise<DailyReport> {
    if (usingMock()) {
      const reports = getMockReports();
      const index = reports.findIndex((r) => r.id === id);
      if (index < 0) throw new ApiError(404, "Report not found.");
      if (reports[index].reviewStatus === "approved") {
        throw new ApiError(409, "Approved reports cannot be reviewed again.");
      }
      const now = new Date().toISOString();
      const review: ReportReview = {
        id: `40000000-0000-0000-0000-${Date.now().toString().padStart(12, "0")}`,
        reportId: id,
        reviewer,
        status: payload.status,
        comment: payload.comment?.trim() ?? "",
        reviewedAt: now,
        createdAt: now,
      };
      const reviewed = touch({
        ...reports[index],
        reviewStatus: payload.status,
        isEditable: payload.status === "approved" ? false : reports[index].isEditable,
        latestReview: review,
        reviews: [review, ...reports[index].reviews],
      });
      reports[index] = reviewed;
      setMockReports(reports);
      return reviewed;
    }

    await api<RawReview>(`/reports/${id}/review`, {
      method: "POST",
      body: { status: payload.status, comment: payload.comment ?? "" },
    });
    return this.getReport(id);
  },
};

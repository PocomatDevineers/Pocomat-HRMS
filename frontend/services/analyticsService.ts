import { endOfMonth, format, startOfMonth, subMonths } from "date-fns";
import { isMockMode } from "@/lib/auth";
import { api } from "@/lib/api";
import { departmentService } from "@/services/departmentService";
import { userService } from "@/services/userService";
import type {
  DepartmentAnalytics,
  DepartmentsAnalyticsResponse,
  LeaveAnalyticsResponse,
  LeaveUtilization,
  MissingReportsAnalyticsResponse,
  OverviewAnalyticsResponse,
  ProjectStatusBreakdown,
  ProjectsAnalyticsResponse,
  ReportsAnalyticsResponse,
  SystemMetrics,
} from "@/types/analytics";

export interface AnalyticsRangeParams {
  department_id?: string;
  date_from?: string;
  date_to?: string;
}

export const analyticsService = {
  async getOverview(departmentId?: string): Promise<OverviewAnalyticsResponse> {
    return api<OverviewAnalyticsResponse>("/analytics/overview", {
      params: departmentId ? { department_id: departmentId } : undefined,
    });
  },

  async getLeaveAnalytics(params?: AnalyticsRangeParams): Promise<LeaveAnalyticsResponse> {
    return api<LeaveAnalyticsResponse>("/analytics/leave", {
      params: params as Record<string, string | undefined>,
    });
  },

  async getReportsAnalytics(params?: AnalyticsRangeParams): Promise<ReportsAnalyticsResponse> {
    return api<ReportsAnalyticsResponse>("/analytics/reports", {
      params: params as Record<string, string | undefined>,
    });
  },

  async getMissingReports(params?: AnalyticsRangeParams): Promise<MissingReportsAnalyticsResponse> {
    return api<MissingReportsAnalyticsResponse>("/analytics/reports/missing", {
      params: params as Record<string, string | undefined>,
    });
  },

  async getProjectsAnalytics(departmentId?: string): Promise<ProjectsAnalyticsResponse> {
    return api<ProjectsAnalyticsResponse>("/analytics/projects", {
      params: departmentId ? { department_id: departmentId } : undefined,
    });
  },

  async getDepartmentsAnalytics(
    params?: AnalyticsRangeParams,
  ): Promise<DepartmentsAnalyticsResponse> {
    return api<DepartmentsAnalyticsResponse>("/analytics/departments", {
      params: params as Record<string, string | undefined>,
    });
  },

  async getSystemMetrics(): Promise<SystemMetrics> {
    if (isMockMode()) {
      return {
        totalEmployees: 8,
        activeEmployees: 8,
        totalDepartments: 3,
        activeDepartments: 3,
        totalProjects: 4,
        activeProjects: 3,
        pendingLeaveRequests: 2,
        pendingProposals: 0,
      };
    }

    const [overview, projectsAnalytics, departmentsPage, allUsersPage] = await Promise.all([
      this.getOverview(),
      this.getProjectsAnalytics(),
      departmentService.getDepartments({ page_size: 100 }),
      userService.getUsers({ page_size: 1 }),
    ]);

    return {
      totalEmployees: allUsersPage.count,
      activeEmployees: overview.headcount_total,
      totalDepartments: departmentsPage.count,
      activeDepartments: departmentsPage.results.filter((d) => d.is_active).length,
      totalProjects: projectsAnalytics.total_projects,
      activeProjects: overview.active_projects_count,
      pendingLeaveRequests: overview.pending_leave_requests_count,
      pendingProposals: 0,
    };
  },

  async getDepartmentAnalytics(): Promise<DepartmentAnalytics[]> {
    if (isMockMode()) return [];
    const [deptAnalytics, projectsAnalytics] = await Promise.all([
      this.getDepartmentsAnalytics(),
      this.getProjectsAnalytics(),
    ]);

    return deptAnalytics.departments.map((d) => ({
      departmentId: d.department_id,
      departmentName: d.name,
      memberCount: d.headcount,
      activeProjects: projectsAnalytics.projects.filter(
        (p) => p.department_id === d.department_id && p.status === "active",
      ).length,
      pendingLeaveRequests: d.pending_leave_requests,
      leaveUtilizationRate: Number(d.leave_days_taken) || 0,
    }));
  },

  async getProjectStatusBreakdown(): Promise<ProjectStatusBreakdown[]> {
    if (isMockMode()) return [];
    const projectsAnalytics = await this.getProjectsAnalytics();
    const total = projectsAnalytics.total_projects;

    const statuses: Array<"planning" | "active" | "on_hold" | "completed" | "archived"> = [
      "planning",
      "active",
      "on_hold",
      "completed",
      "archived",
    ];

    return statuses.map((status) => {
      const count = projectsAnalytics.by_status[status] || 0;
      return {
        status,
        count,
        percentage: total > 0 ? (count / total) * 100 : 0,
      };
    });
  },

  async getLeaveUtilizationTrend(): Promise<LeaveUtilization[]> {
    const now = new Date();
    const dateFrom = format(startOfMonth(subMonths(now, 5)), "yyyy-MM-dd");
    const dateTo = format(endOfMonth(now), "yyyy-MM-dd");
    const leaveAnalytics = await this.getLeaveAnalytics({
      date_from: dateFrom,
      date_to: dateTo,
    });
    return leaveAnalytics.by_month.map((m) => ({
      month: m.month,
      totalDays: Number(m.total_days) || 0,
      approvedDays: Number(m.total_days) || 0,
      rejectedDays: 0,
      pendingDays: 0,
    }));
  },
};

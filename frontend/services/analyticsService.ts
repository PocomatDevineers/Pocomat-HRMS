// Analytics calculation service
// Aggregates data from various backend APIs to generate system-wide metrics

import { endOfMonth, format, startOfMonth, subMonths } from "date-fns";
import { departmentService } from "@/services/departmentService";
import { leaveService } from "@/services/leaveService";
import type {
  DepartmentAnalytics,
  LeaveUtilization,
  ProjectStatusBreakdown,
  SystemMetrics,
  TrendData,
} from "@/types/analytics";
import { projectService } from "./projectService";
import { userService } from "./userService";

// Ask for a large page so totals are not limited to the first few rows
const LARGE_PAGE = 1000;

export const analyticsService = {
  /**
   * Calculate system-wide overview metrics
   */
  async getSystemMetrics(): Promise<SystemMetrics> {
    try {
      // Fetch all required data in parallel
      const [users, departments, projects, leaveRequests] = await Promise.all([
        userService.getUsers({}),
        departmentService.getDepartments(),
        projectService.getProjects({}),
        leaveService.getTeamRequests({ status: "PENDING" }),
      ]);

      return {
        totalEmployees: users.count,
        activeEmployees: users.results.filter((u) => u.is_active).length,
        totalDepartments: departments.count,
        activeDepartments: departments.results.filter((d) => d.is_active).length,
        totalProjects: projects.count,
        activeProjects: projects.results.filter((p) => p.status === "active").length,
        pendingLeaveRequests: leaveRequests.count,
        pendingProposals: 0, // Mock only - no backend
      };
    } catch (error) {
      console.error("Failed to calculate system metrics:", error);
      throw error;
    }
  },

  /**
   * Calculate department-level analytics
   */
  async getDepartmentAnalytics(): Promise<DepartmentAnalytics[]> {
    try {
      const [departments, projects, leaveRequests] = await Promise.all([
        departmentService.getDepartments(),
        projectService.getProjects({}),
        leaveService.getTeamRequests({ pageSize: LARGE_PAGE }),
      ]);

      // TODO: leave requests carry no department, so this is the company-wide count
      const pendingLeave = leaveRequests.results.filter((r) => r.status === "PENDING").length;

      return departments.results.map((dept) => ({
        departmentId: dept.id,
        departmentName: dept.name,
        memberCount: dept.active_member_count,
        activeProjects: projects.results.filter(
          (p) => p.department?.id === dept.id && p.status === "active",
        ).length,
        pendingLeaveRequests: pendingLeave,
        leaveUtilizationRate: 0, // Would require balance data
      }));
    } catch (error) {
      console.error("Failed to calculate department analytics:", error);
      throw error;
    }
  },

  /**
   * Calculate project status breakdown
   */
  async getProjectStatusBreakdown(): Promise<ProjectStatusBreakdown[]> {
    try {
      const projects = await projectService.getProjects({});
      const total = projects.count;

      const statusCounts = projects.results.reduce(
        (acc, project) => {
          acc[project.status] = (acc[project.status] || 0) + 1;
          return acc;
        },
        {} as Record<string, number>,
      );

      const statuses: Array<"planning" | "active" | "on_hold" | "completed" | "archived"> = [
        "planning",
        "active",
        "on_hold",
        "completed",
        "archived",
      ];

      return statuses.map((status) => ({
        status,
        count: statusCounts[status] || 0,
        percentage: total > 0 ? ((statusCounts[status] || 0) / total) * 100 : 0,
      }));
    } catch (error) {
      console.error("Failed to calculate project breakdown:", error);
      throw error;
    }
  },

  /**
   * Calculate leave utilization trend (last 6 months)
   */
  async getLeaveUtilizationTrend(): Promise<LeaveUtilization[]> {
    try {
      const months: LeaveUtilization[] = [];
      const now = new Date();

      for (let i = 5; i >= 0; i--) {
        const monthDate = subMonths(now, i);
        const requests = await leaveService.getTeamRequests({
          from: format(startOfMonth(monthDate), "yyyy-MM-dd"),
          to: format(endOfMonth(monthDate), "yyyy-MM-dd"),
          pageSize: LARGE_PAGE,
        });

        const daysFor = (status?: string) =>
          requests.results
            .filter((r) => !status || r.status === status)
            .reduce((sum, r) => sum + r.daysCount, 0);

        months.push({
          month: format(monthDate, "yyyy-MM"),
          totalDays: daysFor(),
          approvedDays: daysFor("APPROVED"),
          rejectedDays: daysFor("REJECTED"),
          pendingDays: daysFor("PENDING"),
        });
      }

      return months;
    } catch (error) {
      console.error("Failed to calculate leave utilization trend:", error);
      throw error;
    }
  },

  /**
   * Employee trend (last 6 months).
   * Placeholder: repeats today's count because there is no historical data.
   */
  async getEmployeeGrowthTrend(): Promise<TrendData> {
    try {
      const users = await userService.getUsers({});
      const activeCount = users.results.filter((u) => u.is_active).length;
      const now = new Date();

      const dataPoints = Array.from({ length: 6 }, (_, i) => {
        const monthDate = subMonths(now, 5 - i);
        return {
          date: format(monthDate, "yyyy-MM-dd"),
          value: activeCount,
          label: format(monthDate, "MMM yyyy"),
        };
      });

      return {
        label: "Active Employees",
        data: dataPoints,
        color: "#3b82f6",
      };
    } catch (error) {
      console.error("Failed to calculate employee growth:", error);
      throw error;
    }
  },
};
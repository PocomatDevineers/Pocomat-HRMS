// Analytics calculation service
// Aggregates data from various backend APIs to generate system-wide metrics

import { userService } from "./userService";
import { getDepartments } from "./departmentService";
import { projectService } from "./projectService";
import { leaveService } from "@/services/leaveService";
import type {
  SystemMetrics,
  DepartmentAnalytics,
  ProjectStatusBreakdown,
  LeaveUtilization,
  TrendData,
} from "@/types/analytics";
import { startOfMonth, endOfMonth, format, subMonths } from "date-fns";

export const analyticsService = {
  /**
   * Calculate system-wide overview metrics
   */
  async getSystemMetrics(): Promise<SystemMetrics> {
    try {
      // Fetch all required data in parallel
      const [users, departmentsData, projects, leaveRequests] = await Promise.all([
        userService.getUsers({}),
        getDepartments("", {}), // Note: requires token in real app
        projectService.getProjects({}),
        leaveService.getTeamRequests({ status: "PENDING" }),
      ]);
      
      const departments = departmentsData;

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
      const [departmentsData, projects, leaveRequests] = await Promise.all([
        getDepartments("", {}), // Note: requires token in real app
        projectService.getProjects({}),
        leaveService.getTeamRequests({}),
      ]);
      
      const departments = departmentsData;

      return departments.results.map((dept) => {
        const deptProjects = projects.results.filter(
          (p) => p.department?.id === dept.id && p.status === "active"
        );
        const deptLeaveRequests = leaveRequests.results.filter(
          (lr) => lr.status === "PENDING"
        );

        return {
          departmentId: dept.id,
          departmentName: dept.name,
          memberCount: dept.active_member_count,
          activeProjects: deptProjects.length,
          pendingLeaveRequests: deptLeaveRequests.length,
          leaveUtilizationRate: 0, // Would require balance data
        };
      });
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
        {} as Record<string, number>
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
        const monthStart = format(startOfMonth(monthDate), "yyyy-MM-dd");
        const monthEnd = format(endOfMonth(monthDate), "yyyy-MM-dd");

        const requests = await leaveService.getTeamRequests({
          from: monthStart,
          to: monthEnd,
        });

        const approved = requests.results.filter((r) => r.status === "APPROVED");
        const rejected = requests.results.filter((r) => r.status === "REJECTED");
        const pending = requests.results.filter((r) => r.status === "PENDING");

        months.push({
          month: format(monthDate, "yyyy-MM"),
          totalDays: requests.results.reduce((sum, r) => sum + r.daysCount, 0),
          approvedDays: approved.reduce((sum, r) => sum + r.daysCount, 0),
          rejectedDays: rejected.reduce((sum, r) => sum + r.daysCount, 0),
          pendingDays: pending.reduce((sum, r) => sum + r.daysCount, 0),
        });
      }

      return months;
    } catch (error) {
      console.error("Failed to calculate leave utilization trend:", error);
      throw error;
    }
  },

  /**
   * Calculate employee growth trend (last 6 months)
   */
  async getEmployeeGrowthTrend(): Promise<TrendData> {
    try {
      // Note: This would ideally use historical data from audit logs
      // For now, we'll return current snapshot
      const users = await userService.getUsers({});
      const now = new Date();

      const dataPoints = Array.from({ length: 6 }, (_, i) => {
        const monthDate = subMonths(now, 5 - i);
        return {
          date: format(monthDate, "yyyy-MM-dd"),
          value: users.results.filter((u) => u.is_active).length,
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

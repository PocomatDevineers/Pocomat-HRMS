// System-wide analytics types
// Calculated client-side from existing backend APIs

// ── Overview Metrics ──────────────────────────────────────────────────────────

export interface SystemMetrics {
  totalEmployees: number;
  activeEmployees: number;
  totalDepartments: number;
  activeDepartments: number;
  totalProjects: number;
  activeProjects: number;
  pendingLeaveRequests: number;
  pendingProposals: number;
}

// ── Department Analytics ──────────────────────────────────────────────────────

export interface DepartmentAnalytics {
  departmentId: string;
  departmentName: string;
  memberCount: number;
  activeProjects: number;
  pendingLeaveRequests: number;
  leaveUtilizationRate: number; // percentage
}

// ── Leave Analytics ───────────────────────────────────────────────────────────

export interface LeaveUtilization {
  month: string; // YYYY-MM
  totalDays: number;
  approvedDays: number;
  rejectedDays: number;
  pendingDays: number;
}

export interface LeaveTypeDistribution {
  leaveTypeName: string;
  count: number;
  totalDays: number;
  percentage: number;
}

// ── Project Analytics ─────────────────────────────────────────────────────────

export interface ProjectStatusBreakdown {
  status: "planning" | "active" | "on_hold" | "completed" | "archived";
  count: number;
  percentage: number;
}

// ── Report Compliance ─────────────────────────────────────────────────────────

export interface ReportComplianceMetrics {
  totalExpected: number;
  submitted: number;
  pending: number;
  complianceRate: number; // percentage
  byDepartment: {
    departmentName: string;
    expected: number;
    submitted: number;
    complianceRate: number;
  }[];
}

// ── Time Series Data ──────────────────────────────────────────────────────────

export interface TimeSeriesDataPoint {
  date: string; // YYYY-MM-DD
  value: number;
  label?: string;
}

export interface TrendData {
  label: string;
  data: TimeSeriesDataPoint[];
  color?: string;
}

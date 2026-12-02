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

export interface DepartmentAnalytics {
  departmentId: string;
  departmentName: string;
  memberCount: number;
  activeProjects: number;
  pendingLeaveRequests: number;
  leaveUtilizationRate: number;
}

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

export interface ProjectStatusBreakdown {
  status: "planning" | "active" | "on_hold" | "completed" | "archived";
  count: number;
  percentage: number;
}

export interface TimeSeriesDataPoint {
  date: string;
  value: number;
  label?: string;
}

export interface TrendData {
  label: string;
  data: TimeSeriesDataPoint[];
  color?: string;
}

// ── Backend /api/v1/analytics/* exact response types ──────────────────────────

export interface OnLeavePerson {
  user_id: string;
  name: string;
  leave_type_code: string;
  leave_type_name: string;
  start_date: string;
  end_date: string;
  is_half_day: boolean;
}

export interface OverviewAnalyticsResponse {
  as_of_date: string;
  headcount_total: number;
  headcount_by_role: Record<string, number>;
  active_projects_count: number;
  pending_leave_requests_count: number;
  reports_today: {
    submitted_count: number;
    expected_count: number;
    submission_rate: number;
  };
  on_leave_today_count: number;
  people_on_leave_today: OnLeavePerson[];
}

export interface LeaveAnalyticsResponse {
  date_from: string;
  date_to: string;
  by_leave_type: Array<{
    leave_type_id: string;
    code: string;
    name: string;
    total_days: string;
    request_count: number;
  }>;
  by_month: Array<{
    month: string;
    total_days: string;
    request_count: number;
  }>;
  pending_requests_count: number;
  on_leave_today: OnLeavePerson[];
  on_leave_next_7_days: OnLeavePerson[];
}

export interface ReportsAnalyticsResponse {
  date_from: string;
  date_to: string;
  total_expected: number;
  total_submitted: number;
  overall_submission_rate: number;
  daily_submission_rates: Array<{
    date: string;
    expected_count: number;
    submitted_count: number;
    submission_rate: number;
  }>;
  waiting_for_review_count: number;
  average_review_turnaround_hours: number | null;
}

export interface ProjectAnalyticsRow {
  project_id: string;
  name: string;
  status: string;
  department_id: string | null;
  department_code: string | null;
  active_member_count: number;
}

export interface ProjectsAnalyticsResponse {
  as_of_date: string;
  total_projects: number;
  by_status: Record<string, number>;
  projects: ProjectAnalyticsRow[];
  no_reports_last_14_days: ProjectAnalyticsRow[];
}

export interface DepartmentAnalyticsRow {
  department_id: string;
  name: string;
  code: string;
  headcount: number;
  leave_days_taken: string;
  report_submission_rate: number;
  expected_reports: number;
  submitted_reports: number;
  pending_leave_requests: number;
}

export interface DepartmentsAnalyticsResponse {
  date_from: string;
  date_to: string;
  departments: DepartmentAnalyticsRow[];
}

export interface MissingReportPersonRow {
  user_id: string;
  name: string;
  role: string;
  departments: Array<{ id: string; name: string; code: string }>;
  expected_days: number;
  submitted_days: number;
  missing_days: number;
}

export interface MissingReportsAnalyticsResponse {
  date_from: string;
  date_to: string;
  results: MissingReportPersonRow[];
}

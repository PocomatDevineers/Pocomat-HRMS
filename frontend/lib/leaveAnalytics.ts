import type { LeaveRequest, LeaveStatus } from "@/types/leave";
import { parseISO } from "./dates";

export interface MonthlyRequestCount {
  month: string; // "Jan", "Feb", etc.
  monthNumber: number; // 1-12
  count: number;
}

export interface StatusDistribution {
  status: LeaveStatus;
  count: number;
  percentage: number;
}

export interface LeaveTypeDistribution {
  leaveTypeId: string;
  leaveTypeName: string;
  requestCount: number;
  totalDays: number;
}

export interface EmployeeSummary {
  userId: string;
  employeeId: string;
  fullName: string;
  totalRequests: number;
  approvedDays: number;
  pendingDays: number;
  rejectedRequests: number;
  cancelledRequests: number;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Compute requests per month for a given year.
 * Groups by month of startDate.
 */
export function computeMonthlyRequests(requests: LeaveRequest[], year: number): MonthlyRequestCount[] {
  const monthlyCounts = new Map<number, number>();

  // Initialize all months to 0
  for (let i = 1; i <= 12; i++) {
    monthlyCounts.set(i, 0);
  }

  // Count requests by start month
  requests.forEach((req) => {
    const startDate = parseISO(req.startDate);
    if (startDate.getFullYear() === year) {
      const month = startDate.getMonth() + 1; // 1-12
      monthlyCounts.set(month, (monthlyCounts.get(month) || 0) + 1);
    }
  });

  return Array.from(monthlyCounts.entries())
    .map(([monthNumber, count]) => ({
      month: MONTH_NAMES[monthNumber - 1],
      monthNumber,
      count,
    }))
    .sort((a, b) => a.monthNumber - b.monthNumber);
}

/**
 * Compute status distribution (approved, rejected, pending, cancelled).
 */
export function computeStatusDistribution(requests: LeaveRequest[]): StatusDistribution[] {
  const statusCounts = new Map<LeaveStatus, number>();
  const total = requests.length;

  requests.forEach((req) => {
    statusCounts.set(req.status, (statusCounts.get(req.status) || 0) + 1);
  });

  const statuses: LeaveStatus[] = ["APPROVED", "REJECTED", "PENDING", "CANCELLED"];

  return statuses
    .map((status) => {
      const count = statusCounts.get(status) || 0;
      return {
        status,
        count,
        percentage: total > 0 ? Math.round((count / total) * 100) : 0,
      };
    })
    .filter((item) => item.count > 0); // Only include statuses with data
}

/**
 * Compute distribution by leave type (request count + total days).
 */
export function computeLeaveTypeDistribution(requests: LeaveRequest[]): LeaveTypeDistribution[] {
  const typeMap = new Map<string, { name: string; requestCount: number; totalDays: number }>();

  requests.forEach((req) => {
    const existing = typeMap.get(req.leaveType.id);
    if (existing) {
      existing.requestCount++;
      existing.totalDays += req.daysCount;
    } else {
      typeMap.set(req.leaveType.id, {
        name: req.leaveType.name,
        requestCount: 1,
        totalDays: req.daysCount,
      });
    }
  });

  return Array.from(typeMap.entries())
    .map(([leaveTypeId, data]) => ({
      leaveTypeId,
      leaveTypeName: data.name,
      requestCount: data.requestCount,
      totalDays: data.totalDays,
    }))
    .sort((a, b) => b.totalDays - a.totalDays); // Sort by total days descending
}

/**
 * Compute employee summary table (name, employee ID, requests, approved/pending/rejected/cancelled).
 */
export function computeEmployeeSummary(requests: LeaveRequest[]): EmployeeSummary[] {
  const employeeMap = new Map<
    string,
    {
      employeeId: string;
      fullName: string;
      totalRequests: number;
      approvedDays: number;
      pendingDays: number;
      rejectedRequests: number;
      cancelledRequests: number;
    }
  >();

  requests.forEach((req) => {
    const userId = req.requester.id;
    const existing = employeeMap.get(userId);

    if (existing) {
      existing.totalRequests++;
      if (req.status === "APPROVED") {
        existing.approvedDays += req.daysCount;
      } else if (req.status === "PENDING") {
        existing.pendingDays += req.daysCount;
      } else if (req.status === "REJECTED") {
        existing.rejectedRequests++;
      } else if (req.status === "CANCELLED") {
        existing.cancelledRequests++;
      }
    } else {
      employeeMap.set(userId, {
        employeeId: req.requester.employeeId,
        fullName: req.requester.fullName,
        totalRequests: 1,
        approvedDays: req.status === "APPROVED" ? req.daysCount : 0,
        pendingDays: req.status === "PENDING" ? req.daysCount : 0,
        rejectedRequests: req.status === "REJECTED" ? 1 : 0,
        cancelledRequests: req.status === "CANCELLED" ? 1 : 0,
      });
    }
  });

  return Array.from(employeeMap.entries())
    .map(([userId, data]) => ({
      userId,
      ...data,
    }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

/**
 * Generate CSV content from employee summary data.
 * Includes proper escaping for CSV format.
 */
export function generateEmployeeSummaryCSV(summaries: EmployeeSummary[]): string {
  const headers = [
    "Employee ID",
    "Full Name",
    "Total Requests",
    "Approved Days",
    "Pending Days",
    "Rejected Requests",
    "Cancelled Requests",
  ];

  const rows = summaries.map((summary) => [
    escapeCSV(summary.employeeId),
    escapeCSV(summary.fullName),
    summary.totalRequests,
    summary.approvedDays,
    summary.pendingDays,
    summary.rejectedRequests,
    summary.cancelledRequests,
  ]);

  return [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
}

/**
 * Generate CSV content from monthly request data.
 */
export function generateMonthlyRequestCSV(monthlyData: MonthlyRequestCount[], year: number): string {
  const headers = ["Month", "Request Count"];

  const rows = monthlyData.map((data) => [escapeCSV(data.month), data.count]);

  return [`Leave Requests by Month - ${year}`, headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
}

/**
 * Escape CSV field value (handles quotes, commas, newlines).
 */
function escapeCSV(value: string | number): string {
  if (typeof value === "number") return String(value);
  if (!value) return "";

  // If contains comma, quote, or newline, wrap in quotes and escape quotes
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }

  return value;
}

/**
 * Trigger browser download of CSV content.
 */
export function downloadCSV(content: string, filename: string): void {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

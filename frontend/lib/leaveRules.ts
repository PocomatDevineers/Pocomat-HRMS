import type { LeaveReasonCategory, LeaveRequest, LeaveStatus } from "@/types/leave";
import type { SessionUser } from "@/types/auth";
import { diffCalendarDays, getBusinessTodayIso } from "@/lib/dates";
import { DEFAULT_POLICY } from "@/lib/policy";

/**
 * Client-side hints for UI controls. The server is the final authority.
 * Revert eligibility (`canRevert` / `revertDeadlineAt`) comes directly from the backend.
 */

const REASON_CATEGORY_LABELS: Record<LeaveReasonCategory, string> = {
  sick: "Sick / Medical",
  travel: "Travel / Far trip",
  other: "Other",
};

export function formatReasonCategory(category: LeaveReasonCategory | undefined): string {
  if (!category) return REASON_CATEGORY_LABELS.other;
  return REASON_CATEGORY_LABELS[category] ?? REASON_CATEGORY_LABELS.other;
}

/**
 * Hint: Can the current user cancel or revert this leave request?
 * - PENDING: requester only
 * - APPROVED: authoritative `request.canRevert` from backend
 */
export function canCancelHint(
  request: LeaveRequest,
  currentUser: SessionUser | null | undefined,
): boolean {
  if (!currentUser) return false;

  if (request.status === "PENDING") {
    return request.requester.id === currentUser.id;
  }

  if (request.status === "APPROVED") {
    return Boolean(request.canRevert);
  }

  return false;
}

/** Whether a travel request is still within the proof upload window in business timezone. */
export function isWithinTravelProofWindow(
  request: LeaveRequest,
  options?: {
    businessTimezone?: string;
    travelProofWindowDays?: number;
    now?: Date;
  },
): boolean {
  if (request.reasonCategory !== "travel") return true;
  const createdDate = new Date(request.createdAt);
  if (Number.isNaN(createdDate.getTime())) return true;
  const tz = options?.businessTimezone ?? DEFAULT_POLICY.business_timezone;
  const windowDays =
    options?.travelProofWindowDays ?? DEFAULT_POLICY.leave.travel_proof_window_days;
  const now = options?.now ?? new Date();
  const todayIso = getBusinessTodayIso(tz, now);
  const createdIso = getBusinessTodayIso(tz, createdDate);
  const ageDays = diffCalendarDays(todayIso, createdIso);
  return ageDays <= windowDays;
}

/**
 * Hint: Can the current user approve/reject this leave request?
 * - Not your own request
 * - Status: PENDING
 * - Backend policy: Admin role only (managers have read-only access to team leave)
 */
export function canDecideHint(
  request: LeaveRequest,
  currentUser: SessionUser | null | undefined,
): boolean {
  if (!currentUser) return false;

  if (request.requester.id === currentUser.id) {
    return false;
  }

  if (request.status !== "PENDING") {
    return false;
  }

  return currentUser.role === "admin";
}

/**
 * Hint: Get a user-friendly reason why a request cannot be cancelled or reverted.
 */
export function getCancelDisabledReason(
  request: LeaveRequest,
  currentUser: SessionUser | null | undefined,
  revertWindowHours: number = DEFAULT_POLICY.leave.revert_window_hours,
): string {
  if (!currentUser) return "";

  const isRequester = request.requester.id === currentUser.id;
  const isAdmin = currentUser.role === "admin";

  if (request.status === "CANCELLED") {
    return "This request is already cancelled";
  }

  if (request.status === "REJECTED") {
    return "Rejected requests cannot be cancelled";
  }

  if (request.status === "PENDING" && !isRequester) {
    return "Only the requester can cancel a pending request";
  }

  if (request.status === "APPROVED") {
    if (request.canRevert) return "";
    if (!isRequester && !isAdmin) {
      return "Only the requester or an HR administrator can revert an approved leave";
    }
    return `Approved leave can only be reverted within ${revertWindowHours} hours of approval and before its start date has passed`;
  }

  return "";
}

/**
 * Hint: Get a user-friendly reason why a request cannot be decided.
 */
export function getDecideDisabledReason(
  request: LeaveRequest,
  currentUser: SessionUser | null | undefined,
): string {
  if (!currentUser) return "";

  if (request.requester.id === currentUser.id) {
    return "You cannot approve your own request";
  }

  if (request.status !== "PENDING") {
    return `This request is already ${request.status.toLowerCase()}`;
  }

  if (currentUser.role !== "admin") {
    return "Only HR administrators can approve or reject leave requests";
  }

  return "";
}

/**
 * Get a CSS class for status badge styling.
 */
export function getStatusColor(status: LeaveStatus): string {
  switch (status) {
    case "PENDING":
      return "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200";
    case "APPROVED":
      return "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200";
    case "REJECTED":
      return "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200";
    case "CANCELLED":
      return "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300";
    default:
      return "bg-muted text-muted-foreground";
  }
}

/**
 * Check if a date range spans more than one calendar year.
 * Informational helper; monthly leave balances are allocated per calendar month.
 */
export function isCrossYear(startDate: string, endDate: string): boolean {
  return startDate.slice(0, 4) !== endDate.slice(0, 4);
}

/**
 * Check if a start date is in the past (before business today).
 * This is a client-side hint; the backend enforces backdating rules.
 */
export function isBackdated(startDate: string): boolean {
  return startDate < getBusinessTodayIso();
}

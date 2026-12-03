import type { LeaveReasonCategory, LeaveRequest, LeaveStatus } from "@/types/leave";
import type { SessionUser } from "@/types/auth";
import { diffCalendarDays, getBusinessTodayIso } from "@/lib/dates";
import { POLICY } from "@/lib/policy";

/**
 * Client-side hints for UI controls. The server is the final authority.
 * These functions only suggest when to show or hide buttons; never enforce business logic.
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
 * Timestamp when an approved leave request was approved (latest APPROVED decision,
 * or request creation timestamp if no decision record exists).
 */
export function getApprovedAt(request: LeaveRequest): Date | null {
  if (request.status !== "APPROVED") return null;
  const approvedDecision = request.decisions.find((d) => d.decision === "APPROVED");
  const iso = approvedDecision?.decidedAt ?? request.createdAt;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Deadline until which an approved leave request can be reverted (24h from approval). */
export function getRevertDeadline(request: LeaveRequest): Date | null {
  const approvedAt = getApprovedAt(request);
  if (!approvedAt) return null;
  return new Date(approvedAt.getTime() + POLICY.leave.revertWindowHours * 3600 * 1000);
}

/** Whether the current instant is within the 24-hour revert window for an approved request. */
export function isWithinRevertWindow(request: LeaveRequest, now: Date = new Date()): boolean {
  const deadline = getRevertDeadline(request);
  return deadline !== null && now.getTime() <= deadline.getTime();
}

/**
 * Hint: Can the current user revert an APPROVED leave request?
 * - Requester OR Admin
 * - Status: APPROVED
 * - Within 24 hours of approval
 * - Start date is strictly after business today (backend constraint)
 */
export function canRevertApprovedHint(
  request: LeaveRequest,
  currentUser: SessionUser | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!currentUser || request.status !== "APPROVED") return false;
  const isRequester = request.requester.id === currentUser.id;
  const isAdmin = currentUser.role === "admin";
  if (!isRequester && !isAdmin) return false;
  if (!isWithinRevertWindow(request, now)) return false;
  return request.startDate > getBusinessTodayIso(POLICY.businessTimezone, now);
}

/**
 * Hint: Can the current user cancel or revert this leave request?
 * - PENDING: requester only
 * - APPROVED: requester or Admin, inside 24h revert window and before start date
 */
export function canCancelHint(
  request: LeaveRequest,
  currentUser: SessionUser | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!currentUser) return false;

  if (request.status === "PENDING") {
    return request.requester.id === currentUser.id;
  }

  if (request.status === "APPROVED") {
    return canRevertApprovedHint(request, currentUser, now);
  }

  return false;
}

/** Whether a travel request is still within the same-day proof upload window in business timezone. */
export function isWithinTravelProofWindow(
  request: LeaveRequest,
  now: Date = new Date(),
): boolean {
  if (request.reasonCategory !== "travel") return true;
  const createdDate = new Date(request.createdAt);
  if (Number.isNaN(createdDate.getTime())) return true;
  const todayIso = getBusinessTodayIso(POLICY.businessTimezone, now);
  const createdIso = getBusinessTodayIso(POLICY.businessTimezone, createdDate);
  const ageDays = diffCalendarDays(todayIso, createdIso);
  return ageDays <= POLICY.leave.travelProofWindowDays;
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
  now: Date = new Date(),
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
    if (!isRequester && !isAdmin) {
      return "Only the requester or an HR administrator can revert an approved leave";
    }
    if (!isWithinRevertWindow(request, now)) {
      return `Approved leave can only be reverted within ${POLICY.leave.revertWindowHours} hours of approval`;
    }
    const todayIso = getBusinessTodayIso(POLICY.businessTimezone, now);
    if (request.startDate <= todayIso) {
      return "Approved leave cannot be reverted on or after its start date";
    }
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

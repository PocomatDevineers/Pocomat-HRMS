import type { LeaveRequest, LeaveStatus } from "@/types/leave";
import type { SessionUser } from "@/types/auth";
import { parseISO } from "@/lib/dates";

/**
 * Client-side hints for UI controls. The server is the final authority.
 * These functions only suggest when to show or hide buttons; never enforce business logic.
 */

/**
 * Hint: Can the current user cancel this leave request?
 * - Requester only
 * - Status: PENDING, or APPROVED with future start date
 * Note: The backend also checks for conflicts; this is just a UI hint.
 */
export function canCancelHint(request: LeaveRequest, currentUser: SessionUser): boolean {
  // Not the requester
  if (request.requester.id !== currentUser.id) {
    return false;
  }

  // Already cancelled or rejected
  if (request.status === "CANCELLED" || request.status === "REJECTED") {
    return false;
  }

  // Pending: always cancellable
  if (request.status === "PENDING") {
    return true;
  }

  // Approved: cancellable if start date is in the future
  if (request.status === "APPROVED") {
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Start of today
    const startDate = parseISO(request.startDate);
    return startDate > today;
  }

  return false;
}

/**
 * Hint: Can the current user approve/reject this leave request?
 * - Not your own request
 * - Status: PENDING
 * - User must be an approver (admin or department manager)
 * - Requests from admins or managers need another admin (backend enforces this)
 * Note: The backend enforces approval permissions; this is just a UI hint.
 */
export function canDecideHint(request: LeaveRequest, currentUser: SessionUser): boolean {
  // Can't decide your own request
  if (request.requester.id === currentUser.id) {
    return false;
  }

  // Only pending requests can be decided
  if (request.status !== "PENDING") {
    return false;
  }

  // User must be an approver (admin or department manager)
  if (!currentUser.isApprover) {
    return false;
  }

  // Additional check: requests from admins or managers need another admin
  // We show the button anyway; the backend will reject with 403 if not allowed.
  // This keeps the UI simpler and relies on server validation.
  return true;
}

/**
 * Hint: Get a user-friendly reason why a request cannot be cancelled.
 */
export function getCancelDisabledReason(request: LeaveRequest, currentUser: SessionUser): string {
  if (request.requester.id !== currentUser.id) {
    return "You can only cancel your own requests";
  }

  if (request.status === "CANCELLED") {
    return "This request is already cancelled";
  }

  if (request.status === "REJECTED") {
    return "Rejected requests cannot be cancelled";
  }

  if (request.status === "APPROVED") {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startDate = parseISO(request.startDate);
    if (startDate <= today) {
      return "Cannot cancel a leave that has already started";
    }
  }

  return "";
}

/**
 * Hint: Get a user-friendly reason why a request cannot be decided.
 */
export function getDecideDisabledReason(request: LeaveRequest, currentUser: SessionUser): string {
  if (request.requester.id === currentUser.id) {
    return "You cannot approve your own request";
  }

  if (request.status !== "PENDING") {
    return `This request is already ${request.status.toLowerCase()}`;
  }

  if (!currentUser.isApprover) {
    return "Only managers and admins can approve leave requests";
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
 * This is a client-side hint; the backend enforces cross-year validation.
 */
export function isCrossYear(startDate: string, endDate: string): boolean {
  const start = parseISO(startDate);
  const end = parseISO(endDate);
  return start.getFullYear() !== end.getFullYear();
}

/**
 * Check if a start date is in the past (before today).
 * This is a client-side hint; the backend enforces backdating rules.
 */
export function isBackdated(startDate: string): boolean {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = parseISO(startDate);
  return start < today;
}

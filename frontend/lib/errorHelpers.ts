import { ApiError } from "@/lib/api";

/**
 * Extract a user-friendly error message from various error types.
 * Handles ApiError (from our API client), network errors, and unknown errors.
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    // ApiError already has a parsed message from the backend
    return error.message;
  }

  if (error instanceof Error) {
    // Network errors, fetch failures, etc.
    if (error.message.includes("fetch")) {
      return "Unable to connect to the server. Please check your internet connection.";
    }
    return error.message;
  }

  if (typeof error === "string") {
    return error;
  }

  return "An unexpected error occurred. Please try again.";
}

/**
 * Map backend field errors (snake_case) to frontend form field names (camelCase).
 * Returns undefined if no field errors exist.
 */
export function mapFieldErrors(error: unknown): Record<string, string> | undefined {
  if (!(error instanceof ApiError) || !error.fieldErrors) {
    return undefined;
  }

  const { fieldErrors } = error;
  const mapped: Record<string, string> = {};

  // Map backend snake_case to frontend camelCase
  const fieldMap: Record<string, string> = {
    leave_type_id: "leaveTypeId",
    start_date: "startDate",
    end_date: "endDate",
    is_half_day: "isHalfDay",
    reason_category: "reasonCategory",
    report_date: "reportDate",
    project_id: "projectId",
    corrected_first_in: "correctedFirstIn",
    corrected_last_out: "correctedLastOut",
    status_override: "statusOverride",
    user_id: "userId",
  };

  for (const [backendField, messages] of Object.entries(fieldErrors)) {
    const frontendField = fieldMap[backendField] || backendField;
    mapped[frontendField] = messages[0] || "Invalid value";
  }

  return Object.keys(mapped).length > 0 ? mapped : undefined;
}

/**
 * Get a form-level error message (non-field errors from the backend).
 * Returns undefined if no non-field errors exist.
 */
export function getNonFieldError(error: unknown): string | undefined {
  if (!(error instanceof ApiError) || !error.fieldErrors) {
    return undefined;
  }

  const nonFieldErrors = error.fieldErrors.non_field_errors;
  return nonFieldErrors?.[0];
}

/**
 * Check if an error is a 401 Unauthorized (should redirect to login).
 */
export function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

/**
 * Check if an error is a 403 Forbidden (permission denied).
 */
export function isForbidden(error: unknown): boolean {
  return error instanceof ApiError && error.status === 403;
}

/**
 * Check if an error is a 404 Not Found.
 */
export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

/**
 * Check if an error is a 409 Conflict (e.g., overlapping leave, already decided).
 */
export function isConflict(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409;
}

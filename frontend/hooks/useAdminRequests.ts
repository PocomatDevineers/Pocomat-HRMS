import { useCallback } from "react";
import { useAsync } from "@/hooks/useAsync";
import { leaveService } from "@/services/leaveService";
import type { LeaveListParams, Paginated, LeaveRequest } from "@/types/leave";

/**
 * Hook to fetch team leave requests (admin or department manager view).
 * - Admins: ALL requests across the organization
 * - Department managers: Requests from members of managed departments
 * - Others: 403 Forbidden (treat as "not an approver")
 * 
 * Supports pagination and filtering (status, leave type, user, department, date range, year).
 * 
 * @param params - Optional filters (status, leaveTypeId, userId, departmentId, from, to, year, page, pageSize)
 * 
 * @example
 * ```tsx
 * const { data, loading, error, reload } = useAdminRequests({
 *   status: "PENDING",
 *   year: 2024,
 *   page: 1,
 *   pageSize: 20,
 * });
 * ```
 */
export function useAdminRequests(params?: LeaveListParams) {
  const fetchRequests = useCallback(
    () => leaveService.getTeamRequests(params),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      params?.status,
      params?.leaveTypeId,
      params?.userId,
      params?.departmentId,
      params?.from,
      params?.to,
      params?.month,
      params?.year,
      params?.page,
      params?.pageSize,
    ]
  );
  return useAsync<Paginated<LeaveRequest>>(fetchRequests);
}

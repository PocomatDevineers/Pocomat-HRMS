import { useCallback } from "react";
import { useAsync } from "@/hooks/useAsync";
import { leaveService } from "@/services/leaveService";
import type { LeaveListParams, Paginated, LeaveRequest } from "@/types/leave";

/**
 * Hook to fetch the current user's own leave requests.
 * Supports pagination and filtering (status, leave type, date range, year).
 * Returns ALL the user's requests (even for admins - this is not a team view).
 * 
 * @param params - Optional filters (status, leaveTypeId, from, to, year, page, pageSize)
 * 
 * @example
 * ```tsx
 * const { data, loading, error, reload } = useMyRequests({
 *   status: "PENDING",
 *   year: 2024,
 *   page: 1,
 *   pageSize: 10,
 * });
 * ```
 */
export function useMyRequests(params?: LeaveListParams) {
  const fetchRequests = useCallback(
    () => leaveService.getMyRequests(params),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [params?.status, params?.leaveTypeId, params?.from, params?.to, params?.month, params?.year, params?.page, params?.pageSize]
  );
  return useAsync<Paginated<LeaveRequest>>(fetchRequests);
}

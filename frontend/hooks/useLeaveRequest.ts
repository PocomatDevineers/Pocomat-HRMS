import { useCallback } from "react";
import { useAsync } from "@/hooks/useAsync";
import { leaveService } from "@/services/leaveService";
import type { LeaveRequest } from "@/types/leave";

/**
 * Hook to fetch a single leave request by ID.
 * Used in detail pages for showing full request information.
 * 
 * @param id - Leave request ID
 * 
 * @example
 * ```tsx
 * const { data: request, loading, error, reload } = useLeaveRequest(id);
 * ```
 */
export function useLeaveRequest(id: string) {
  const fetchRequest = useCallback(
    () => leaveService.getRequest(id),
    [id]
  );
  return useAsync<LeaveRequest>(fetchRequest);
}

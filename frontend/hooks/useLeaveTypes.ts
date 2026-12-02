import { useCallback } from "react";
import { useAsync } from "@/hooks/useAsync";
import { leaveService } from "@/services/leaveService";
import type { LeaveType } from "@/types/leave";

/**
 * Hook to fetch all active leave types.
 * Caches the result until manually reloaded.
 * 
 * @example
 * ```tsx
 * const { data: leaveTypes, loading, error, reload } = useLeaveTypes();
 * ```
 */
export function useLeaveTypes() {
  const fetchLeaveTypes = useCallback(() => leaveService.getLeaveTypes(), []);
  return useAsync<LeaveType[]>(fetchLeaveTypes);
}

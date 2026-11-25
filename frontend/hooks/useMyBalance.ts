import { useCallback } from "react";
import { useAsync } from "@/hooks/useAsync";
import { leaveService } from "@/services/leaveService";
import type { LeaveBalance } from "@/types/leave";

/**
 * Hook to fetch the current user's leave balances for a specific year.
 * Defaults to the current leave year if not specified.
 * 
 * @param year - Leave year (optional, defaults to current leave year)
 * 
 * @example
 * ```tsx
 * const { data: balances, loading, error, reload } = useMyBalance(2024);
 * ```
 */
export function useMyBalance(year?: number) {
  const fetchBalances = useCallback(
    () => leaveService.getMyBalances(year),
    [year]
  );
  return useAsync<LeaveBalance[]>(fetchBalances);
}

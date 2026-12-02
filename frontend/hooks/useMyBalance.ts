import { useCallback } from "react";
import { useAsync } from "@/hooks/useAsync";
import { leaveService } from "@/services/leaveService";
import type { LeaveBalance } from "@/types/leave";

/**
 * Fetch the current user's monthly leave balances.
 * @param month Optional YYYY-MM string (defaults to current business month on backend).
 */
export function useMyBalance(month?: string) {
  const fetchBalances = useCallback(() => leaveService.getMyBalances(month), [month]);
  return useAsync<LeaveBalance[]>(fetchBalances);
}

import { useCallback, useEffect } from "react";
import { useAsync } from "@/hooks/useAsync";
import { leaveService } from "@/services/leaveService";
import type { LeaveBalance } from "@/types/leave";

const LEAVE_BALANCE_CHANGED_EVENT = "pocomat:leave-balance-changed";

export function notifyLeaveBalanceChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(LEAVE_BALANCE_CHANGED_EVENT));
  }
}

/**
 * Fetch the current user's monthly leave balances.
 * @param month Optional YYYY-MM string (defaults to current business month on backend).
 * @param skip Optional boolean to defer fetching until prerequisites are ready.
 */
export function useMyBalance(month?: string, skip = false) {
  const fetchBalances = useCallback(() => leaveService.getMyBalances(month), [month]);
  const state = useAsync<LeaveBalance[]>(fetchBalances, skip);
  const { reload } = state;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleBalanceChange = () => {
      if (!skip) reload();
    };
    window.addEventListener(LEAVE_BALANCE_CHANGED_EVENT, handleBalanceChange);
    return () => {
      window.removeEventListener(LEAVE_BALANCE_CHANGED_EVENT, handleBalanceChange);
    };
  }, [reload, skip]);

  return state;
}

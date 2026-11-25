import { useCallback } from "react";
import { useAsync } from "@/hooks/useAsync";
import { leaveService } from "@/services/leaveService";
import type { Holiday } from "@/types/leave";

/**
 * Hook to fetch all holidays.
 * Everyone can list; admins can create/delete via leaveService directly.
 * 
 * @example
 * ```tsx
 * const { data: holidays, loading, error, reload } = useHolidays();
 * ```
 */
export function useHolidays() {
  const fetchHolidays = useCallback(() => leaveService.getHolidays(), []);
  return useAsync<Holiday[]>(fetchHolidays);
}

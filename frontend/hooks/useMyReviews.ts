// Hook to fetch employee's performance reviews

import { useCallback } from "react";
import { useAsync } from "./useAsync";
import { performanceService } from "@/services/performanceService";
import type { ReviewFilterParams } from "@/types/performance";

export function useMyReviews(filters?: ReviewFilterParams) {
  const callback = useCallback(async () => {
    return performanceService.getMyReviews(filters);
  }, [JSON.stringify(filters)]);

  return useAsync(callback, false);
}

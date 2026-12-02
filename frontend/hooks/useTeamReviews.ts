// Hook to fetch team member reviews (manager view)

import { useCallback } from "react";
import { useAsync } from "./useAsync";
import { performanceService } from "@/services/performanceService";
import type { ReviewFilterParams } from "@/types/performance";

export function useTeamReviews(filters?: ReviewFilterParams) {
  const callback = useCallback(async () => {
    return performanceService.getTeamReviews(filters);
  }, [JSON.stringify(filters)]);

  return useAsync(callback, false);
}

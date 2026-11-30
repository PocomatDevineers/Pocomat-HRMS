// Hook to fetch single performance review

import { useCallback } from "react";
import { useAsync } from "./useAsync";
import { performanceService } from "@/services/performanceService";

export function useReviewById(id: string) {
  const callback = useCallback(async () => {
    return performanceService.getMyReview(id);
  }, [id]);

  return useAsync(callback, false);
}

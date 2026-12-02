// Hook to fetch single goal with details

import { useCallback } from "react";
import { useAsync } from "./useAsync";
import { goalService } from "@/services/goalService";

export function useGoalById(id: string) {
  const callback = useCallback(async () => {
    return goalService.getMyGoal(id);
  }, [id]);

  return useAsync(callback, false);
}

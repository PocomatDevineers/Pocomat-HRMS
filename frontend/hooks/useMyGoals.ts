// Hook to fetch employee's goals

import { useCallback } from "react";
import { useAsync } from "./useAsync";
import { goalService } from "@/services/goalService";
import type { GoalFilterParams } from "@/types/goal";

export function useMyGoals(filters?: GoalFilterParams) {
  const callback = useCallback(async () => {
    return goalService.getMyGoals(filters);
  }, [JSON.stringify(filters)]);

  return useAsync(callback, false);
}

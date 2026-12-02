// Hook to fetch current user's tasks

import { useCallback } from "react";
import { useAsync } from "./useAsync";
import { taskService } from "@/services/taskService";
import type { TaskFilterParams } from "@/types/task";

export function useMyTasks(filters?: TaskFilterParams) {
  const key = JSON.stringify(filters ?? {});

  const fetchTasks = useCallback(
    () => taskService.getMyTasks(JSON.parse(key) as TaskFilterParams),
    [key],
  );

  return useAsync(fetchTasks);
}
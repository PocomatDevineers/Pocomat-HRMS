// Hook to fetch a single task by ID

import { useCallback } from "react";
import { useAsync } from "./useAsync";
import { taskService } from "@/services/taskService";

export function useTaskById(id: string | null) {
  const fetchTask = useCallback(
    async () => (id ? taskService.getTask(id) : null),
    [id],
  );

  return useAsync(fetchTask, !id);
}
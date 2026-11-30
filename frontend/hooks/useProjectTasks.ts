// Hook to fetch all tasks for a specific project (admin/lead view)

import { useCallback } from "react";
import { useAsync } from "./useAsync";
import { taskService } from "@/services/taskService";

export function useProjectTasks(projectId: string) {
  const callback = useCallback(async () => {
    const data = await taskService.getMyTasks({ project: projectId });
    return data;
  }, [projectId]);
  
  return useAsync(callback, false);
}

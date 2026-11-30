// Hook to fetch all projects (admin view)

import { useCallback } from "react";
import { useAsync } from "./useAsync";
import { projectService } from "@/services/projectService";
import type { ProjectFilterParams } from "@/types/project";

export function useProjects(filters?: ProjectFilterParams) {
  const callback = useCallback(async () => {
    const data = await projectService.getProjects(filters);
    return data;
  }, [JSON.stringify(filters)]);
  
  return useAsync(callback, false);
}

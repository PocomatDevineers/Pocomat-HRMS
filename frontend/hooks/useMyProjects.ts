// Hook to fetch current user's project memberships

import { useCallback } from "react";
import { useAsync } from "./useAsync";
import { projectService } from "@/services/projectService";
import type { ProjectFilterParams } from "@/types/project";

export function useMyProjects(filters?: ProjectFilterParams) {
  // A string stays equal between renders even if the filters object is new
  const key = JSON.stringify(filters ?? {});

  const fetchProjects = useCallback(
    () => projectService.getMyProjects(JSON.parse(key) as ProjectFilterParams),
    [key],
  );

  return useAsync(fetchProjects);
}
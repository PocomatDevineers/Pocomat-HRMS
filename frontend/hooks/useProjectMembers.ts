// Hook to fetch project members

import { useCallback } from "react";
import { useAsync } from "./useAsync";
import { projectService } from "@/services/projectService";
import type { ProjectMemberFilterParams } from "@/types/project";

export function useProjectMembers(projectId: string | null, filters?: ProjectMemberFilterParams) {
  const key = JSON.stringify(filters ?? {});

  const fetchMembers = useCallback(
    async () =>
      projectId
        ? projectService.getProjectMembers(projectId, JSON.parse(key) as ProjectMemberFilterParams)
        : null,
    [projectId, key],
  );

  return useAsync(fetchMembers, !projectId);
}
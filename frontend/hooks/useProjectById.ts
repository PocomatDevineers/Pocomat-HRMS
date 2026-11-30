// Hook to fetch a single project by ID

import { useCallback } from "react";
import { useAsync } from "./useAsync";
import { projectService } from "@/services/projectService";

export function useProjectById(id: string | null) {
  const fetchProject = useCallback(
    async () => (id ? projectService.getProject(id) : null),
    [id],
  );

  return useAsync(fetchProject, !id);
}
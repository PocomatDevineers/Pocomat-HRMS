// Hook to fetch paginated users list

import { useCallback } from "react";
import { useAsync } from "./useAsync";
import { userService } from "@/services/userService";
import type { UserFilterParams } from "@/types/user";

export function useUsers(filters?: UserFilterParams) {
  const callback = useCallback(async () => {
    return userService.getUsers(filters);
  }, [JSON.stringify(filters)]);

  return useAsync(callback, false);
}

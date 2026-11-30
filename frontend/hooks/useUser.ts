// Hook to fetch a single user by ID

import { useAsync } from "./useAsync";
import { userService } from "@/services/userService";

export function useUser(id: string | null) {
  const callback = async () => {
    if (!id) return null;
    return userService.getUser(id);
  };

  return useAsync(callback, !id);
}

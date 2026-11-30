"use client";

import { useEffect, useState } from "react";
import { getCurrentUser } from "@/lib/auth";
import type { SessionUser } from "@/types/auth";

// null until the browser has loaded the user
export function useCurrentUser() {
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    setUser(getCurrentUser());
  }, []);

  return user;
}
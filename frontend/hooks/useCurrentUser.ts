"use client";

import { useSyncExternalStore } from "react";
import { getSessionUser, subscribeToSession } from "@/lib/auth";
import type { SessionUser } from "@/types/auth";

/**
 * The signed-in user, or null while loading or when nobody is signed in.
 * The server snapshot is null, so server and first client render match (no hydration warning).
 */
export function useCurrentUser(): SessionUser | null {
  return useSyncExternalStore(subscribeToSession, getSessionUser, () => null);
}
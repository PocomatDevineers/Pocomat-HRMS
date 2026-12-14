// Access-token helpers used by the API client.

import { getAuth } from "@/lib/auth";

// The login page also stores the token under this key
export const ACCESS_TOKEN_KEY = "hrms_access_token";

const LEGACY_KEYS = [ACCESS_TOKEN_KEY, "access_token", "accessToken"];

export function getAccessToken(): string | null {
  const fromLogin = getAuth()?.access;
  if (fromLogin) return fromLogin;

  if (typeof window === "undefined") return null;
  try {
    for (const key of LEGACY_KEYS) {
      const value = window.localStorage.getItem(key);
      if (value) return value;
    }
  } catch {
    // localStorage can be unavailable in private browsing modes
  }
  return null;
}

export function isAuthenticated(): boolean {
  return Boolean(getAccessToken());
}

export function clearAccessToken(): void {
  if (typeof window === "undefined") return;
  try {
    LEGACY_KEYS.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // ignore
  }
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem("pocomat_auth");
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { refresh?: string } | null;
    return parsed?.refresh ?? null;
  } catch {
    return null;
  }
}

export function saveAccessToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, token);
  } catch {
    // ignore
  }
}

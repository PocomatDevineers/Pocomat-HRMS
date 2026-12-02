import { clearAuth, getAuth } from "@/lib/auth";

export const ACCESS_TOKEN_KEY = "hrms_access_token";

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${name}=`;
  const entry = document.cookie.split("; ").find((c) => c.startsWith(prefix));
  return entry ? decodeURIComponent(entry.slice(prefix.length)) : null;
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;

  const auth = getAuth();
  if (auth?.access) return auth.access;

  try {
    const stored =
      window.localStorage.getItem(ACCESS_TOKEN_KEY) ??
      window.localStorage.getItem("access_token") ??
      window.localStorage.getItem("accessToken");
    if (stored) return stored;
  } catch {
    // localStorage can be unavailable in private browsing modes
  }

  return readCookie("access_token") ?? readCookie("access");
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return getAuth()?.refresh ?? null;
}

export function isAuthenticated(): boolean {
  return Boolean(getAccessToken());
}

export function clearAccessToken(): void {
  clearAuth();
}

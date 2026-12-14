import type { SessionUser, UserRole } from "@/types/auth";
import type { UserProfile } from "@/types/profile";

/* ------------------------------------------------------------------ */
/* Real session (saved by the login page)                              */
/* ------------------------------------------------------------------ */

export type AuthUser = {
  id: string;
  email: string;
  employee_id: string;
  role: UserRole;
  full_name: string;
  is_approver?: boolean;          // true for admin or active department manager
  must_change_password?: boolean; // true until user changes temporary password
  access: string;                 // JWT access token
  refresh: string;                // JWT refresh token
};

const AUTH_KEY = "pocomat_auth";
const SESSION_EVENT = "pocomat:session-change";

const VALID_ROLES: readonly string[] = ["admin", "employee", "intern", "student"];

function readStorage(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // storage unavailable
  }
}

function notifySessionChange() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(SESSION_EVENT));
}

export function saveAuth(user: AuthUser): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(AUTH_KEY, JSON.stringify(user));
  notifySessionChange();
}

/**
 * The saved login, or null. localStorage can hold old, partial or hand-edited
 * values, so a record without the essential fields counts as "not signed in"
 * instead of crashing every page that uses the shell.
 */
export function getAuth(): AuthUser | null {
  const raw = readStorage(AUTH_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AuthUser> | null;
    if (
      !parsed ||
      typeof parsed.id !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.role !== "string" ||
      !VALID_ROLES.includes(parsed.role)
    ) {
      return null;
    }
    return parsed as AuthUser;
  } catch {
    return null;
  }
}

export function updateAuthTokens(
  access: string,
  refresh: string,
  mustChangePassword?: boolean,
): void {
  const current = getAuth();
  if (!current) return;
  saveAuth({
    ...current,
    access,
    refresh,
    ...(mustChangePassword !== undefined ? { must_change_password: mustChangePassword } : {}),
  });
}

export function userProfileToAuthUser(
  user: UserProfile,
  tokens: { access: string; refresh: string; must_change_password?: boolean },
): AuthUser {
  const fullName =
    [user.profile?.first_name, user.profile?.last_name].filter(Boolean).join(" ").trim() ||
    user.email;
  const isApprover =
    user.role === "admin" ||
    (user.departments ?? []).some((d) => d.is_manager && d.end_date === null);

  return {
    id: user.id,
    email: user.email,
    employee_id: user.employee_id,
    role: user.role,
    full_name: fullName,
    is_approver: isApprover,
    must_change_password: tokens.must_change_password ?? user.must_change_password,
    access: tokens.access,
    refresh: tokens.refresh,
  };
}

export function syncAuthFromUserProfile(user: UserProfile): void {
  const current = getAuth();
  if (!current) return;
  saveAuth(
    userProfileToAuthUser(user, {
      access: current.access,
      refresh: current.refresh,
      must_change_password: user.must_change_password,
    }),
  );
}

export function clearAuth(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(AUTH_KEY);
    window.localStorage.removeItem("hrms_access_token");
    window.localStorage.removeItem("access_token");
    window.localStorage.removeItem("accessToken");
  } catch {
    // ignore
  }
  notifySessionChange();
}

export function isLoggedIn(): boolean {
  return getSessionUser() !== null;
}

type AuthUserShape = AuthUser & {
  first_name?: string;
  last_name?: string;
  profile?: { first_name?: string; last_name?: string } | null;
};

function resolveFullName(auth: AuthUserShape): string {
  const direct = (auth.full_name ?? "").trim();
  if (direct) return direct;
  const first = auth.first_name ?? auth.profile?.first_name ?? "";
  const last = auth.last_name ?? auth.profile?.last_name ?? "";
  return `${first} ${last}`.trim();
}

function toSessionUser(auth: AuthUserShape): SessionUser {
  const fullName = resolveFullName(auth);
  const parts = fullName.split(/\s+/).filter(Boolean);
  return {
    id: auth.id,
    email: auth.email,
    employeeId: auth.employee_id ?? "",
    role: auth.role,
    mustChangePassword: auth.must_change_password ?? false,
    firstName: parts[0] ?? "",
    lastName: parts.slice(1).join(" "),
    fullName: fullName || auth.email || "User",
    isApprover: auth.role === "admin" || auth.is_approver === true,
  };
}

/* ------------------------------------------------------------------ */
/* Current user                                                        */
/* ------------------------------------------------------------------ */

let cache: { raw: string; user: SessionUser | null } | null = null;

/**
 * The signed-in user, or null.
 * Returns the same object until the stored value changes, which
 * useSyncExternalStore requires.
 */
export function getSessionUser(): SessionUser | null {
  if (typeof window === "undefined") return null;

  const raw = readStorage(AUTH_KEY) ?? "";
  if (cache && cache.raw === raw) return cache.user;

  const auth = getAuth();
  const user = auth ? toSessionUser(auth) : null;
  cache = { raw, user };
  return user;
}

/**
 * Compatibility for older layouts that call getCurrentUser() directly.
 * Returns null when nobody is signed in.
 */
export function getCurrentUser(): SessionUser | null {
  return getSessionUser();
}

export function isAuthenticated(): boolean {
  return getSessionUser() !== null;
}

/** 
 * Mock mode has been removed. This function always returns false.
 * @deprecated Mock mode is no longer supported
 */
export function isMockMode(): boolean {
  return false;
}

/**
 * Sync auth from user profile has been removed.
 * @deprecated This function is no longer needed
 */
export function syncAuthFromUserProfile(): void {
  // No-op: function removed but kept for compatibility
}

/** For useSyncExternalStore: re-run when the session changes in this tab or another. */
export function subscribeToSession(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", onChange);
  window.addEventListener(SESSION_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(SESSION_EVENT, onChange);
  };
}

/* ------------------------------------------------------------------ */
/* Mock mode — always false now that the real backend is running       */
/* ------------------------------------------------------------------ */

/** @deprecated Mock mode is disabled. Always returns false. */
export function isMockMode(): boolean {
  return process.env.NEXT_PUBLIC_USE_MOCK_API === "true";
}

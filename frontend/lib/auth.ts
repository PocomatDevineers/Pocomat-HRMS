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

export const AUTH_KEY = "pocomat_auth";
const MOCK_USER_STORAGE_KEY = "mock-current-user";
const SESSION_EVENT = "pocomat:session-change";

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

export function getAuth(): AuthUser | null {
  const raw = readStorage(AUTH_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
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

function toSessionUser(auth: AuthUser): SessionUser {
  const parts = auth.full_name.trim().split(/\s+/).filter(Boolean);
  const firstName = parts[0] ?? "";
  const lastName = parts.slice(1).join(" ");
  return {
    id: auth.id,
    email: auth.email,
    employeeId: auth.employee_id,
    role: auth.role,
    mustChangePassword: auth.must_change_password ?? false,
    firstName,
    lastName,
    fullName: auth.full_name.trim() || auth.email,
    isApprover: auth.role === "admin" || auth.is_approver === true,
  };
}

/* ------------------------------------------------------------------ */
/* Mock users (development only)                                       */
/* ------------------------------------------------------------------ */

export const MOCK_USERS = {
  admin: {
    id: "00000000-0000-0000-0000-000000000001",
    email: "mamata@pocomat.com",
    employeeId: "EMP0000",
    role: "admin" as const,
    mustChangePassword: false,
    firstName: "Mamata",
    lastName: "Thapa",
    fullName: "Mamata Thapa",
    isApprover: true,
  },
  employee: {
    id: "10000000-0000-0000-0000-000000000001",
    email: "sneha.gurung@pocomat.com",
    employeeId: "EMP0001",
    role: "employee" as const,
    mustChangePassword: false,
    firstName: "Sneha",
    lastName: "Gurung",
    fullName: "Sneha Gurung",
    isApprover: false,
  },
  manager: {
    id: "10000000-0000-0000-0000-000000000003",
    email: "rajesh.shrestha@pocomat.com",
    employeeId: "EMP0003",
    role: "employee" as const,
    mustChangePassword: false,
    firstName: "Rajesh",
    lastName: "Shrestha",
    fullName: "Rajesh Shrestha",
    isApprover: true,
  },
  colleague: {
    id: "10000000-0000-0000-0000-000000000002",
    email: "anish.raman@pocomat.com",
    employeeId: "EMP0002",
    role: "employee" as const,
    mustChangePassword: false,
    firstName: "Anish",
    lastName: "Raman",
    fullName: "Anish Raman",
    isApprover: false,
  },
} as const;

type MockUserKey = keyof typeof MOCK_USERS;

function isMockKey(value: string | null): value is MockUserKey {
  return value !== null && Object.prototype.hasOwnProperty.call(MOCK_USERS, value);
}

export function isMockMode(): boolean {
  return process.env.NEXT_PUBLIC_USE_MOCK_API === "true";
}

export function getCurrentMockUserKey(): MockUserKey {
  const stored = readStorage(MOCK_USER_STORAGE_KEY);
  return isMockKey(stored) ? stored : "employee";
}

export function switchMockUser(userKey: MockUserKey): void {
  if (typeof window === "undefined") return;

  if (process.env.NODE_ENV === "production") {
    console.warn("Mock user switching is disabled in production");
    return;
  }

  try {
    window.localStorage.setItem(MOCK_USER_STORAGE_KEY, userKey);
    notifySessionChange();

    const target = MOCK_USERS[userKey].role === "admin" ? "/admin/dashboard" : "/employee/dashboard";
    window.location.href = target;
  } catch {
    console.error("Failed to switch mock user");
  }
}

/* ------------------------------------------------------------------ */
/* Current user                                                        */
/* ------------------------------------------------------------------ */

let cache: { raw: string; user: SessionUser | null } | null = null;

/**
 * The signed-in user, or null.
 * - Mock mode (NEXT_PUBLIC_USE_MOCK_API=true): the selected mock user.
 * - Otherwise: the user saved by the login page.
 * Returns the same object until the stored value changes, which
 * useSyncExternalStore requires.
 */
export function getSessionUser(): SessionUser | null {
  if (typeof window === "undefined") return null;

  if (isMockMode()) return MOCK_USERS[getCurrentMockUserKey()];

  const raw = readStorage(AUTH_KEY) ?? "";
  if (cache && cache.raw === raw) return cache.user;

  const auth = getAuth();
  const user = auth ? toSessionUser(auth) : null;
  cache = { raw, user };
  return user;
}

/**
 * Compatibility for components that call getCurrentUser() directly.
 */
export function getCurrentUser(): SessionUser {
  return getSessionUser() ?? MOCK_USERS.employee;
}

export function isAuthenticated(): boolean {
  return getSessionUser() !== null;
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

// What we store after a successful login
export type AuthUser = {
  id: string;
  email: string;
  employee_id: string;
  role: "admin" | "employee" | "intern";
  full_name: string;
  access: string;   // JWT access token (used in API calls later)
  refresh: string;  // JWT refresh token
};

const AUTH_KEY = "pocomat_auth";

// Save user to localStorage after login
export function saveAuth(user: AuthUser): void {
  localStorage.setItem(AUTH_KEY, JSON.stringify(user));
}

// Read the logged-in user from localStorage
export function getAuth(): AuthUser | null {
  if (typeof window === "undefined") return null; // SSR guard
  const raw = localStorage.getItem(AUTH_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

// Clear auth on logout
export function clearAuth(): void {
  localStorage.removeItem(AUTH_KEY);
}

// Check if someone is logged in
export function isLoggedIn(): boolean {
  return getAuth() !== null;
}
import type { SessionUser } from "@/types/auth";

// ── Mock authentication (leave-management features) ──────────────────────────

const MOCK_USER_STORAGE_KEY = "mock-current-user";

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

function getMockUser(): SessionUser {
  if (typeof window === "undefined") return MOCK_USERS.employee;

  try {
    const stored = localStorage.getItem(MOCK_USER_STORAGE_KEY);

    if (stored && stored in MOCK_USERS) {
      return MOCK_USERS[stored as keyof typeof MOCK_USERS];
    }
  } catch {
    // localStorage unavailable
  }

  return MOCK_USERS.employee;
}

export function switchMockUser(
  userKey: keyof typeof MOCK_USERS
): void {
  if (typeof window === "undefined") return;

  if (process.env.NODE_ENV === "production") {
    console.warn("Mock user switching is disabled in production");
    return;
  }

  try {
    localStorage.setItem(MOCK_USER_STORAGE_KEY, userKey);
    window.location.reload();
  } catch {
    console.error("Failed to switch mock user");
  }
}

export function getCurrentMockUserKey(): keyof typeof MOCK_USERS {
  if (typeof window === "undefined") return "employee";

  try {
    const stored = localStorage.getItem(MOCK_USER_STORAGE_KEY);

    if (stored && stored in MOCK_USERS) {
      return stored as keyof typeof MOCK_USERS;
    }
  } catch {
    // localStorage unavailable
  }

  return "employee";
}

export function getCurrentUser(): SessionUser {
  return getMockUser();
}

export function isAuthenticated(): boolean {
  return true;
}

export function isMockMode(): boolean {
  return process.env.NEXT_PUBLIC_USE_MOCK_API === "true";
}

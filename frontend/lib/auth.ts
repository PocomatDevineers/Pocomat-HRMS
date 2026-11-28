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

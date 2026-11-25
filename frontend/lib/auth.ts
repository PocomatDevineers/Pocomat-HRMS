import type { SessionUser } from "@/types/auth";

/**
 * TODO: Replace with actual auth implementation (NextAuth, Clerk, etc.)
 * This is a stub for development that returns a mock user.
 */
export function getCurrentUser(): SessionUser {
  // For now, return a mock user. Replace with actual session/token parsing.
  return {
    id: "user-1",
    email: "admin@pocomat.com",
    employeeId: "EMP001",
    role: "admin",
    mustChangePassword: false,
    firstName: "Admin",
    lastName: "User",
    fullName: "Admin User",
    isApprover: true,
  };
}

/**
 * Check if user is authenticated.
 * TODO: Implement actual auth check.
 */
export function isAuthenticated(): boolean {
  // Stub: always true for development
  return true;
}

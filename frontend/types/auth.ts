export type UserRole = "admin" | "employee" | "intern" | "student";

export interface SessionUser {
  id: string;
  email: string;
  employeeId: string;
  role: UserRole;
  mustChangePassword: boolean;
  firstName: string;
  lastName: string;
  fullName: string;
  isApprover: boolean; // admin OR active department manager (see lib/approver.ts)
}
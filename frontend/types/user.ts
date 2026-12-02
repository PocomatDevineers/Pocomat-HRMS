// User management types
// Mirrors backend: accounts/api/serializers.py

// ── Enums ─────────────────────────────────────────────────────────────────────

export type UserRole = "admin" | "employee" | "intern" | "student";

// ── Department Summary (from user context) ────────────────────────────────────

export interface UserDepartmentSummary {
  id: string;
  name: string;
  code: string;
  is_manager: boolean;
  joined_at: string;
}

// ── Employee Profile ──────────────────────────────────────────────────────────

export interface EmployeeProfile {
  designation: string;
  phone: string;
  join_date: string; // YYYY-MM-DD
  birth_date: string | null;
  address: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
}

// ── User ──────────────────────────────────────────────────────────────────────

/** Mirrors UserSerializer — GET /api/v1/users, /api/v1/me */
export interface User {
  id: string;
  email: string;
  employee_id: string;
  role: UserRole;
  first_name: string;
  last_name: string;
  is_active: boolean;
  must_change_password: boolean;
  password_changed_at: string | null;
  created_at: string;
  updated_at: string;
  profile: EmployeeProfile;
  departments: UserDepartmentSummary[];
}

// ── Paginated Response ────────────────────────────────────────────────────────

export interface PaginatedUsers {
  count: number;
  next: string | null;
  previous: string | null;
  results: User[];
}

// ── Request Payloads ──────────────────────────────────────────────────────────

/** POST /api/v1/users — UserCreateRequestSerializer */
export interface CreateUserPayload {
  first_name: string;
  last_name: string;
  role: UserRole;
  designation: string;
  phone?: string;
  join_date?: string; // YYYY-MM-DD
  email?: string; // Optional, auto-generated if not provided
  employee_id?: string; // Optional, auto-generated if not provided
  birth_date?: string | null;
  address?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
}

/** Response from POST /api/v1/users */
export interface CreateUserResponse {
  user: User;
  temporary_password: string;
}

/** PATCH /api/v1/users/:id — UserUpdateRequestSerializer */
export interface UpdateUserPayload {
  email?: string;
  role?: UserRole;
  first_name?: string;
  last_name?: string;
  designation?: string;
  phone?: string;
  birth_date?: string | null;
  address?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  reason?: string; // Required for role changes
}

/** POST /api/v1/users/:id/activate or /deactivate */
export interface UserActionPayload {
  reason?: string;
}

/** Response from POST /api/v1/users/:id/reset-password */
export interface AdminResetPasswordResponse {
  user: User;
  temporary_password: string;
}

// ── Filter Params ─────────────────────────────────────────────────────────────

/** Mirrors UserFilter */
export interface UserFilterParams {
  role?: UserRole;
  department?: string; // UUID
  search?: string; // searches first_name, last_name, email, employee_id
  is_active?: boolean;
  ordering?: string; // employee_id | email | role | created_at (prefix - for desc)
  page?: number;
  page_size?: number;
}

// User management types — mirrors backend accounts/api/serializers.py

export type UserRole = "admin" | "employee" | "intern" | "student";

export interface UserDepartmentSummary {
  id: string;
  department_id: string;
  department_name: string;
  department_code: string;
  is_manager: boolean;
  start_date: string;
  end_date: string | null;
}

export interface EmployeeProfile {
  first_name: string;
  last_name: string;
  phone: string;
  designation: string;
  join_date: string; // YYYY-MM-DD
  end_date: string | null;
  notes: string;
}

/** Mirrors UserSerializer — GET /api/v1/users, /api/v1/me */
export interface User {
  id: string;
  email: string;
  employee_id: string;
  role: UserRole;
  is_active: boolean;
  must_change_password: boolean;
  password_changed_at: string | null;
  last_login: string | null;
  created_at: string;
  updated_at: string;
  profile: EmployeeProfile | null;
  departments: UserDepartmentSummary[];
}

export interface PaginatedUsers {
  count: number;
  next: string | null;
  previous: string | null;
  results: User[];
}

/** POST /api/v1/users — UserCreateRequestSerializer */
export interface CreateUserPayload {
  first_name: string;
  last_name: string;
  role?: UserRole;
  email?: string;
  employee_id?: string;
  phone?: string;
  designation?: string;
  join_date?: string; // YYYY-MM-DD
  end_date?: string | null;
  notes?: string;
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
  phone?: string;
  designation?: string;
  join_date?: string;
  end_date?: string | null;
  notes?: string;
  reason?: string;
}

/** POST /api/v1/users/:id/activate, /deactivate, /reset-password */
export interface UserActionPayload {
  reason?: string;
}

/** Response from POST /api/v1/users/:id/reset-password */
export interface AdminResetPasswordResponse {
  user: User;
  temporary_password: string;
}

/** Mirrors UserFilter */
export interface UserFilterParams {
  role?: UserRole;
  department?: string; // UUID
  search?: string;
  is_active?: boolean;
  ordering?: string; // employee_id | email | role | created_at | is_active
  page?: number;
  page_size?: number;
}

// Mirrors backend: accounts/api/serializers.py → UserSerializer

// ── Profile ───────────────────────────────────────────────────────────────────

/** Mirrors EmployeeProfileSummarySerializer */
export interface EmployeeProfile {
  first_name: string
  last_name: string
  phone: string
  designation: string
  join_date: string        // ISO date YYYY-MM-DD
  end_date: string | null
  notes: string
}

// ── Department membership ─────────────────────────────────────────────────────

/** Mirrors ActiveDepartmentMembershipSummarySerializer */
export interface ActiveDepartmentMembership {
  id: string
  department_id: string
  department_name: string
  department_code: string
  is_manager: boolean
  start_date: string
  end_date: string | null
}

// ── Full user (GET /api/me) ───────────────────────────────────────────────────

/** Mirrors UserSerializer */
export interface UserProfile {
  id: string
  email: string
  employee_id: string
  role: 'admin' | 'employee' | 'intern' | 'student'
  is_active: boolean
  must_change_password: boolean
  password_changed_at: string | null
  last_login: string | null
  created_at: string
  updated_at: string
  profile: EmployeeProfile | null
  departments: ActiveDepartmentMembership[]
}

// ── Update payload (PATCH /api/users/:id) ────────────────────────────────────

/** Mirrors UserUpdateRequestSerializer */
export interface UpdateProfilePayload {
  first_name?: string
  last_name?: string
  phone?: string
  designation?: string
  join_date?: string
  end_date?: string | null
  notes?: string
  email?: string
}

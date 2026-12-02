//Department structure definition
export interface Department {
  id: string
  name: string
  code: string
  description: string
  is_active: boolean
  archived_at: string | null
  active_member_count: number
  created_at: string
  updated_at: string
}

// Membership (defines basic information of assigned employee)
export interface MembershipUser {
  id: string
  email: string
  employee_id: string
  role: string
  is_active: boolean
  first_name: string
  last_name: string
}

//Relation between employee and department
export interface DepartmentMembership {
  id: string
  department_id: string
  user: MembershipUser
  is_manager: boolean
  start_date: string
  end_date: string | null
  is_open: boolean
  created_at: string
  updated_at: string
}

//Request payloads (used to send data from frontend to backend during API Call)

/** POST /api/departments  →  DepartmentCreateRequestSerializer */
//used to create new department
export interface CreateDepartmentPayload {
  name: string
  code: string
  description?: string
}

/** PATCH /api/departments/:id  →  DepartmentUpdateRequestSerializer */
//update existing department information
export interface UpdateDepartmentPayload {
  name?: string
  code?: string
  description?: string
}

/** POST /api/departments/:id/archive  →  DepartmentArchiveRequestSerializer */
//archive/inactive state
export interface ArchiveDepartmentPayload {
  reason?: string
}

/** POST /api/departments/:id/members  →  MembershipCreateRequestSerializer */
//add new employee
export interface AddMemberPayload {
  user_id: string
  is_manager?: boolean
  start_date?: string
  reason?: string
}

/** PATCH /api/departments/:id/members/:membership_id  →  MembershipUpdateRequestSerializer */
//to update existing department membership 
export interface UpdateMembershipPayload {
  is_manager?: boolean
  start_date?: string
  end_date?: string | null
  reason?: string
}

/** DELETE /api/departments/:id/members/:membership_id  →  MembershipCloseRequestSerializer */
export interface CloseMembershipPayload {
  end_date?: string
  reason?: string
}

// Paginated responses 

export interface PaginatedDepartments {
  count: number
  next: string | null
  previous: string | null
  results: Department[]
}

export interface PaginatedMemberships {
  count: number
  next: string | null
  previous: string | null
  results: DepartmentMembership[]
}

// ── Filter params — mirrors DepartmentFilter / DepartmentMembershipFilter 

export interface DepartmentFilterParams {
  search?: string        // searches name, code, description
  is_active?: boolean
  ordering?: string      // name | code | is_active | created_at  (prefix - for desc)
  page?: number
  page_size?: number
}

export interface MembershipFilterParams {
  is_manager?: boolean
  active_only?: boolean  // true → end_date is null only
  user?: string          // UUID
  ordering?: string
  page?: number
  page_size?: number
}

// Calls the Django REST API for the department module.
//creates connection between frontend and backend for department module
import { mockDepartmentsPage } from '@/mocks/departmentMockApi'
import type {
  AddMemberPayload,
  ArchiveDepartmentPayload,
  CloseMembershipPayload,
  CreateDepartmentPayload,
  Department,
  DepartmentFilterParams,
  DepartmentMembership,
  MembershipFilterParams,
  PaginatedDepartments,
  PaginatedMemberships,
  UpdateDepartmentPayload,
  UpdateMembershipPayload,
} from '@/types/department'

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000/api'
const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK_API === 'true'

// Helpers 

function authHeaders(token: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  }
}

//for search, filter and sorting URL
function buildQuery(params: Record<string, unknown>): string {
  const qs = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      qs.set(key, String(value))
    }
  }
  const str = qs.toString()
  return str ? `?${str}` : ''
}

//handle responses from backend
async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body?.detail ?? body?.message ?? `HTTP ${res.status}`)
  }
  return res.json() as Promise<T>
}

// Departments API functions

/**
 * GET /api/departments
 * Admins see active + archived. Employees see active only.
 * Filters: search (name/code/description), is_active, ordering
 */
export async function getDepartments(
  token: string,
  filters: DepartmentFilterParams = {},
): Promise<PaginatedDepartments> {
  if (USE_MOCK) return mockDepartmentsPage // must come before fetch

  const url = `${BASE_URL}/departments${buildQuery(filters as Record<string, unknown>)}`
  const res = await fetch(url, { headers: authHeaders(token) })
  return handleResponse<PaginatedDepartments>(res)
}

/**
 * GET /api/departments/:id
 * Any authenticated user. Employees cannot see archived departments.
 */
export async function getDepartmentById(
  token: string,
  id: string,
): Promise<Department> {
  const res = await fetch(`${BASE_URL}/departments/${id}`, {
    headers: authHeaders(token),
  })
  return handleResponse<Department>(res)
}

/**
 * POST /api/departments
 * Admin only. Creates a new active department.
 * Errors: 409 if name or code already exists (case-insensitive).
 */
export async function createDepartment(
  token: string,
  payload: CreateDepartmentPayload,
): Promise<Department> {
  const res = await fetch(`${BASE_URL}/departments`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  })
  return handleResponse<Department>(res)
}

/**
 * PATCH /api/departments/:id
 * Admin only. Partial update: name, code, or description.
 * Errors: 409 if updated name or code conflicts with an existing one.
 */
export async function updateDepartment(
  token: string,
  id: string,
  payload: UpdateDepartmentPayload,
): Promise<Department> {
  const res = await fetch(`${BASE_URL}/departments/${id}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  })
  return handleResponse<Department>(res)
}

/**
 * POST /api/departments/:id/archive
 * Admin only. Soft-archives the department (sets is_active=false, archived_at).
 * Departments are never hard-deleted.
 */
export async function archiveDepartment(
  token: string,
  id: string,
  payload: ArchiveDepartmentPayload = {},
): Promise<Department> {
  const res = await fetch(`${BASE_URL}/departments/${id}/archive`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  })
  return handleResponse<Department>(res)
}

// Memberships API functions

/**
 * GET /api/departments/:id/members
 * Scoped by role:
 *   Admin   → all memberships
 *   Manager → all memberships of their department
 *   Employee → own membership only
 * Filters: is_manager, active_only, user (UUID), ordering
 */
export async function getDepartmentMembers(
  token: string,
  departmentId: string,
  filters: MembershipFilterParams = {},
): Promise<PaginatedMemberships> {
  const url = `${BASE_URL}/departments/${departmentId}/members${buildQuery(filters as Record<string, unknown>)}`
  const res = await fetch(url, { headers: authHeaders(token) })
  return handleResponse<PaginatedMemberships>(res)
}

/**
 * POST /api/departments/:id/members
 * Admin only. Adds a user to the department.
 * Errors: 409 if the user already has an open membership in this department.
 */
export async function addDepartmentMember(
  token: string,
  departmentId: string,
  payload: AddMemberPayload,
): Promise<DepartmentMembership> {
  const res = await fetch(`${BASE_URL}/departments/${departmentId}/members`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  })
  return handleResponse<DepartmentMembership>(res)
}

/**
 * PATCH /api/departments/:id/members/:membership_id
 * Admin only. Updates is_manager, start_date, or end_date.
 */
export async function updateDepartmentMember(
  token: string,
  departmentId: string,
  membershipId: string,
  payload: UpdateMembershipPayload,
): Promise<DepartmentMembership> {
  const res = await fetch(
    `${BASE_URL}/departments/${departmentId}/members/${membershipId}`,
    {
      method: 'PATCH',
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    },
  )
  return handleResponse<DepartmentMembership>(res)
}

/**
 * DELETE /api/departments/:id/members/:membership_id
 * Admin only. Closes the membership by setting end_date. Never hard-deletes.
 * Errors: 409 if the membership is already closed.
 */
export async function closeDepartmentMembership(
  token: string,
  departmentId: string,
  membershipId: string,
  payload: CloseMembershipPayload = {},
): Promise<DepartmentMembership> {
  const res = await fetch(
    `${BASE_URL}/departments/${departmentId}/members/${membershipId}`,
    {
      method: 'DELETE',
      headers: authHeaders(token),
      body: JSON.stringify(payload),
    },
  )
  return handleResponse<DepartmentMembership>(res)
}

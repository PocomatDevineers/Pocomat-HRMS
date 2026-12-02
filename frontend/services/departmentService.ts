// Department management API service
// Backend: organization/api/urls.py

import { api } from "@/lib/api";
import { mockDepartmentsPage } from "@/mocks/departmentMockApi";
import type {
  AddMemberPayload,
  CreateDepartmentPayload,
  Department,
  DepartmentFilterParams,
  DepartmentMembership,
  MembershipFilterParams,
  PaginatedDepartments,
  PaginatedMemberships,
  UpdateDepartmentPayload,
  UpdateMembershipPayload,
} from "@/types/department";

const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK_API === "true";

// Build query params: skip empty values, send booleans as "true" / "false"
const toQuery = (params: object = {}) => {
  const query: Record<string, string | number | undefined> = {};

  Object.entries(params).forEach(([key, value]) => {
    if (typeof value === "string" || typeof value === "number") {
      query[key] = value;
    } else if (typeof value === "boolean") {
      query[key] = String(value);
    }
  });

  return query;
};

export const departmentService = {
  // ── Departments ─────────────────────────────────────────────────────────────

  /** List departments (filtered by role and permissions) */
  async getDepartments(filters?: DepartmentFilterParams): Promise<PaginatedDepartments> {
    // Mock mode returns every department and ignores filters
    if (USE_MOCK) return mockDepartmentsPage;
    return api<PaginatedDepartments>("/departments", { params: toQuery(filters) });
  },

  /** Get a single department */
  async getDepartment(id: string): Promise<Department> {
    return api<Department>(`/departments/${id}`);
  },

  /** Create department (Admin only) */
  async createDepartment(payload: CreateDepartmentPayload): Promise<Department> {
    return api<Department>("/departments", { method: "POST", body: payload });
  },

  /** Update department */
  async updateDepartment(id: string, payload: UpdateDepartmentPayload): Promise<Department> {
    return api<Department>(`/departments/${id}`, { method: "PATCH", body: payload });
  },

  /** Archive department (Admin only) */
  async archiveDepartment(id: string): Promise<Department> {
    return api<Department>(`/departments/${id}/archive`, { method: "POST" });
  },

  // ── Department Members ──────────────────────────────────────────────────────

  /** List department members */
  async getDepartmentMembers(
    departmentId: string,
    filters?: MembershipFilterParams,
  ): Promise<PaginatedMemberships> {
    return api<PaginatedMemberships>(`/departments/${departmentId}/members`, {
      params: toQuery(filters),
    });
  },

  /** Add member to department */
  async addDepartmentMember(
    departmentId: string,
    payload: AddMemberPayload,
  ): Promise<DepartmentMembership> {
    return api<DepartmentMembership>(`/departments/${departmentId}/members`, {
      method: "POST",
      body: payload,
    });
  },

  /** Update a membership */
  async updateDepartmentMember(
    departmentId: string,
    membershipId: string,
    payload: UpdateMembershipPayload,
  ): Promise<DepartmentMembership> {
    return api<DepartmentMembership>(`/departments/${departmentId}/members/${membershipId}`, {
      method: "PATCH",
      body: payload,
    });
  },

  /** Remove member from department (the backend keeps the history) */
  async removeDepartmentMember(
    departmentId: string,
    membershipId: string,
  ): Promise<DepartmentMembership> {
    return api<DepartmentMembership>(`/departments/${departmentId}/members/${membershipId}`, {
      method: "DELETE",
    });
  },
};
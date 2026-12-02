import { api } from "@/lib/api";
import { isMockMode } from "@/lib/auth";
import { mockDepartments, mockDepartmentsPage, mockMemberships } from "@/mocks/departmentMockApi";
import type {
  AddMemberPayload,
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
} from "@/types/department";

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
  async getDepartments(filters?: DepartmentFilterParams): Promise<PaginatedDepartments> {
    if (isMockMode()) return mockDepartmentsPage;
    return api<PaginatedDepartments>("/departments", { params: toQuery(filters) });
  },

  async getDepartment(id: string): Promise<Department> {
    if (isMockMode()) {
      const found = mockDepartments.find((d) => d.id === id);
      if (!found) throw new Error("Department not found");
      return found;
    }
    return api<Department>(`/departments/${id}`);
  },

  async createDepartment(payload: CreateDepartmentPayload): Promise<Department> {
    return api<Department>("/departments", { method: "POST", body: payload });
  },

  async updateDepartment(id: string, payload: UpdateDepartmentPayload): Promise<Department> {
    return api<Department>(`/departments/${id}`, { method: "PATCH", body: payload });
  },

  async archiveDepartment(id: string, reason = ""): Promise<Department> {
    return api<Department>(`/departments/${id}/archive`, {
      method: "POST",
      body: reason ? { reason } : {},
    });
  },

  async getDepartmentMembers(
    departmentId: string,
    filters?: MembershipFilterParams,
  ): Promise<PaginatedMemberships> {
    if (isMockMode()) {
      const filtered = mockMemberships.filter(
        (m) => m.department_id === departmentId && (!filters?.active_only || m.is_open),
      );
      return { count: filtered.length, next: null, previous: null, results: filtered };
    }
    return api<PaginatedMemberships>(`/departments/${departmentId}/members`, {
      params: toQuery(filters),
    });
  },

  async addDepartmentMember(
    departmentId: string,
    payload: AddMemberPayload,
  ): Promise<DepartmentMembership> {
    return api<DepartmentMembership>(`/departments/${departmentId}/members`, {
      method: "POST",
      body: payload,
    });
  },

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

  async removeDepartmentMember(
    departmentId: string,
    membershipId: string,
    payload?: CloseMembershipPayload,
  ): Promise<DepartmentMembership> {
    return api<DepartmentMembership>(`/departments/${departmentId}/members/${membershipId}`, {
      method: "DELETE",
      body: payload ?? {},
    });
  },
};

// Project API service with mock/real switch
// Backend: projects/api/urls.py

import { api } from "@/lib/api";
import type {
  AddProjectMemberPayload,
  CreateProjectPayload,
  MyProject,
  PaginatedMyProjects,
  PaginatedProjectMembers,
  PaginatedProjects,
  Project,
  ProjectFilterParams,
  ProjectMember,
  ProjectMemberFilterParams,
  UpdateProjectPayload,
} from "@/types/project";
import {
  mapMyProject,
  mapProject,
  mapProjectMember,
  toMyProjectsPage,
  toProjectMembersPage,
  toProjectsPage,
} from "./projectMappers";
import { mockProjectApi } from "@/mocks/projectMockApi";

// Check if mock API should be used
const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK_API === "true";

type Page<R> = R[] | { count: number; results: R[] };

// Build query string for filters
const toQuery = (p: ProjectFilterParams | ProjectMemberFilterParams = {}) => {
  const query: Record<string, string | number | undefined> = {
    page: p.page,
    page_size: p.page_size,
  };
  
  // Add other params, converting boolean to string
  Object.entries(p).forEach(([key, value]) => {
    if (key !== 'page' && key !== 'page_size' && value !== undefined) {
      query[key] = typeof value === 'boolean' ? String(value) : value as string | number;
    }
  });
  
  return query;
};

export const projectService = {
  // ── Projects ────────────────────────────────────────────────────────────────

  /**
   * GET /api/v1/projects
   * List projects scoped by role (admin: all, manager: managed departments + memberships, employee: memberships only)
   */
  async getProjects(filters?: ProjectFilterParams): Promise<PaginatedProjects> {
    if (USE_MOCK) return mockProjectApi.getProjects(filters);
    const data = await api<Page<unknown>>("/projects", { params: toQuery(filters) });
    return toProjectsPage(data as any);
  },

  /**
   * GET /api/v1/projects/:id
   * Get single project (scoped to visible projects)
   */
  async getProject(id: string): Promise<Project> {
    if (USE_MOCK) return mockProjectApi.getProject(id);
    const data = await api<unknown>(`/projects/${id}`);
    return mapProject(data as any);
  },

  /**
   * POST /api/v1/projects
   * Create project (Admin or Department Manager only)
   */
  async createProject(payload: CreateProjectPayload): Promise<Project> {
    if (USE_MOCK) return mockProjectApi.createProject(payload);
    const data = await api<unknown>("/projects", {
      method: "POST",
      body: {
        name: payload.name,
        description: payload.description || "",
        status: payload.status || "planning",
        start_date: payload.start_date,
        end_date: payload.end_date,
        department_id: payload.department_id,
      },
    });
    return mapProject(data as any);
  },

  /**
   * PATCH /api/v1/projects/:id
   * Update project (Admin, Department Manager, or Project Lead)
   */
  async updateProject(id: string, payload: UpdateProjectPayload): Promise<Project> {
    if (USE_MOCK) return mockProjectApi.updateProject(id, payload);
    const data = await api<unknown>(`/projects/${id}`, {
      method: "PATCH",
      body: payload,
    });
    return mapProject(data as any);
  },

  /**
   * GET /api/v1/me/projects
   * Get current user's active project memberships
   */
  async getMyProjects(filters?: ProjectFilterParams): Promise<PaginatedMyProjects> {
    if (USE_MOCK) return mockProjectApi.getMyProjects(filters);
    const data = await api<Page<unknown>>("/me/projects", { params: toQuery(filters) });
    return toMyProjectsPage(data as any);
  },

  // ── Project Members ─────────────────────────────────────────────────────────

  /**
   * GET /api/v1/projects/:id/members
   * List project members (filtered by role and permissions)
   */
  async getProjectMembers(projectId: string, filters?: ProjectMemberFilterParams): Promise<PaginatedProjectMembers> {
    if (USE_MOCK) return mockProjectApi.getProjectMembers(projectId, filters);
    const data = await api<Page<unknown>>(`/projects/${projectId}/members`, { params: toQuery(filters) });
    return toProjectMembersPage(data as any);
  },

  /**
   * POST /api/v1/projects/:id/members
   * Add member to project (Admin, Department Manager, or Project Lead)
   */
  async addProjectMember(projectId: string, payload: AddProjectMemberPayload): Promise<ProjectMember> {
    if (USE_MOCK) return mockProjectApi.addProjectMember(projectId, payload);
    const data = await api<unknown>(`/projects/${projectId}/members`, {
      method: "POST",
      body: {
        user_id: payload.user_id,
        role_in_project: payload.role_in_project || "member",
      },
    });
    return mapProjectMember(data as any);
  },

  /**
   * DELETE /api/v1/projects/:id/members/:user_id
   * Remove member from project (soft-delete, sets left_at)
   */
  async removeProjectMember(projectId: string, userId: string): Promise<ProjectMember> {
    if (USE_MOCK) return mockProjectApi.removeProjectMember(projectId, userId);
    const data = await api<unknown>(`/projects/${projectId}/members/${userId}`, {
      method: "DELETE",
    });
    return mapProjectMember(data as any);
  },
};

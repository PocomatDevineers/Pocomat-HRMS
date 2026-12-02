// Project management types
// Mirrors backend: projects/api/serializers.py

// ── Enums ─────────────────────────────────────────────────────────────────────

export type ProjectStatus = "planning" | "active" | "on_hold" | "completed" | "archived";
export type ProjectMemberRole = "lead" | "member";

// ── User Summary ──────────────────────────────────────────────────────────────

export interface ProjectUserSummary {
  id: string;
  email: string;
  employee_id: string;
  role: string;
  first_name: string;
  last_name: string;
}

// ── Department Summary ────────────────────────────────────────────────────────

export interface ProjectDepartmentSummary {
  id: string;
  name: string;
  code: string;
}

// ── Project ───────────────────────────────────────────────────────────────────

/** Mirrors ProjectSerializer — GET /api/v1/projects */
export interface Project {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  start_date: string; // YYYY-MM-DD
  end_date: string | null;
  department: ProjectDepartmentSummary | null;
  created_by: ProjectUserSummary;
  active_member_count: number;
  created_at: string;
  updated_at: string;
}

/** Mirrors MyProjectSerializer — GET /api/v1/me/projects */
export interface MyProject extends Project {
  my_role_in_project: ProjectMemberRole | null;
  my_joined_at: string | null;
}

// ── Project Member ────────────────────────────────────────────────────────────

/** Mirrors ProjectMemberSerializer — GET /api/v1/projects/:id/members */
export interface ProjectMember {
  id: string;
  project_id: string;
  user: ProjectUserSummary;
  role_in_project: ProjectMemberRole;
  joined_at: string;
  left_at: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// ── Paginated Responses ───────────────────────────────────────────────────────

export interface PaginatedProjects {
  count: number;
  next: string | null;
  previous: string | null;
  results: Project[];
}

export interface PaginatedMyProjects {
  count: number;
  next: string | null;
  previous: string | null;
  results: MyProject[];
}

export interface PaginatedProjectMembers {
  count: number;
  next: string | null;
  previous: string | null;
  results: ProjectMember[];
}

// ── Request Payloads ──────────────────────────────────────────────────────────

/** POST /api/v1/projects — ProjectCreateRequestSerializer */
export interface CreateProjectPayload {
  name: string;
  description?: string;
  status?: ProjectStatus;
  start_date?: string; // YYYY-MM-DD
  end_date?: string | null;
  department_id?: string | null;
}

/** PATCH /api/v1/projects/:id — ProjectUpdateRequestSerializer */
export interface UpdateProjectPayload {
  name?: string;
  description?: string;
  status?: ProjectStatus;
  start_date?: string;
  end_date?: string | null;
  department_id?: string | null;
}

/** POST /api/v1/projects/:id/members — ProjectMemberCreateRequestSerializer */
export interface AddProjectMemberPayload {
  user_id: string;
  role_in_project?: ProjectMemberRole;
}

// ── Filter Params ─────────────────────────────────────────────────────────────

/** Mirrors ProjectFilter */
export interface ProjectFilterParams {
  status?: ProjectStatus;
  department?: string; // UUID
  search?: string; // searches name
  ordering?: string; // name | status | start_date | end_date | created_at (prefix - for desc)
  page?: number;
  page_size?: number;
}

/** Mirrors ProjectMemberFilter */
export interface ProjectMemberFilterParams {
  role_in_project?: ProjectMemberRole;
  active_only?: boolean;
  ordering?: string;
  page?: number;
  page_size?: number;
}

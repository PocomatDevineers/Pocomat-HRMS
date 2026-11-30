// Mappers to convert backend snake_case to frontend camelCase
// Backend: projects/api/serializers.py

import type {
  MyProject,
  PaginatedMyProjects,
  PaginatedProjectMembers,
  PaginatedProjects,
  Project,
  ProjectDepartmentSummary,
  ProjectMember,
  ProjectMemberRole,
  ProjectStatus,
  ProjectUserSummary,
} from "@/types/project";

// ── Raw Backend Types ─────────────────────────────────────────────────────────

interface RawUser {
  id: string;
  email: string;
  employee_id: string;
  role: string;
  first_name: string;
  last_name: string;
}

interface RawDepartment {
  id: string;
  name: string;
  code: string;
}

interface RawProject {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  start_date: string;
  end_date: string | null;
  department: RawDepartment | null;
  created_by: RawUser;
  active_member_count: number;
  created_at: string;
  updated_at: string;
}

interface RawMyProject extends RawProject {
  my_role_in_project: ProjectMemberRole | null;
  my_joined_at: string | null;
}

interface RawProjectMember {
  id: string;
  project_id: string;
  user: RawUser;
  role_in_project: ProjectMemberRole;
  joined_at: string;
  left_at: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface RawPage<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

// ── Mappers ───────────────────────────────────────────────────────────────────

export function mapUser(raw: RawUser): ProjectUserSummary {
  return {
    id: raw.id,
    email: raw.email,
    employee_id: raw.employee_id,
    role: raw.role,
    first_name: raw.first_name,
    last_name: raw.last_name,
  };
}

export function mapDepartment(raw: RawDepartment): ProjectDepartmentSummary {
  return {
    id: raw.id,
    name: raw.name,
    code: raw.code,
  };
}

export function mapProject(raw: RawProject): Project {
  return {
    id: raw.id,
    name: raw.name,
    description: raw.description,
    status: raw.status,
    start_date: raw.start_date,
    end_date: raw.end_date,
    department: raw.department ? mapDepartment(raw.department) : null,
    created_by: mapUser(raw.created_by),
    active_member_count: raw.active_member_count,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  };
}

export function mapMyProject(raw: RawMyProject): MyProject {
  return {
    ...mapProject(raw),
    my_role_in_project: raw.my_role_in_project,
    my_joined_at: raw.my_joined_at,
  };
}

export function mapProjectMember(raw: RawProjectMember): ProjectMember {
  return {
    id: raw.id,
    project_id: raw.project_id,
    user: mapUser(raw.user),
    role_in_project: raw.role_in_project,
    joined_at: raw.joined_at,
    left_at: raw.left_at,
    is_active: raw.is_active,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  };
}

// ── Page Mappers ──────────────────────────────────────────────────────────────

export function toProjectsPage(raw: RawPage<RawProject> | RawProject[]): PaginatedProjects {
  if (Array.isArray(raw)) {
    return { count: raw.length, next: null, previous: null, results: raw.map(mapProject) };
  }
  return {
    count: raw.count,
    next: raw.next,
    previous: raw.previous,
    results: raw.results.map(mapProject),
  };
}

export function toMyProjectsPage(raw: RawPage<RawMyProject> | RawMyProject[]): PaginatedMyProjects {
  if (Array.isArray(raw)) {
    return { count: raw.length, next: null, previous: null, results: raw.map(mapMyProject) };
  }
  return {
    count: raw.count,
    next: raw.next,
    previous: raw.previous,
    results: raw.results.map(mapMyProject),
  };
}

export function toProjectMembersPage(raw: RawPage<RawProjectMember> | RawProjectMember[]): PaginatedProjectMembers {
  if (Array.isArray(raw)) {
    return { count: raw.length, next: null, previous: null, results: raw.map(mapProjectMember) };
  }
  return {
    count: raw.count,
    next: raw.next,
    previous: raw.previous,
    results: raw.results.map(mapProjectMember),
  };
}

/**
 * Mock Project API with the same methods as projectService.
 * Projects and members are saved in localStorage.
 */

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
  ProjectUserSummary,
  UpdateProjectPayload,
} from "@/types/project";

const STORAGE_KEY_PROJECTS = "mock-projects";
const STORAGE_KEY_MEMBERS = "mock-project-members";

// ── Mock Users (reuse from dailyReportMockApi pattern) ───────────────────────

export const mockAdmin: ProjectUserSummary = {
  id: "00000000-0000-0000-0000-000000000001",
  email: "mamata@pocomat.com",
  employee_id: "EMP0000",
  role: "admin",
  first_name: "Mamata",
  last_name: "Thapa",
};

export const mockEmployee: ProjectUserSummary = {
  id: "10000000-0000-0000-0000-000000000001",
  email: "sneha.gurung@pocomat.com",
  employee_id: "EMP0001",
  role: "employee",
  first_name: "Sneha",
  last_name: "Gurung",
};

export const mockColleague: ProjectUserSummary = {
  id: "10000000-0000-0000-0000-000000000002",
  email: "anish.raman@pocomat.com",
  employee_id: "EMP0002",
  role: "employee",
  first_name: "Anish",
  last_name: "Raman",
};

export const mockManager: ProjectUserSummary = {
  id: "10000000-0000-0000-0000-000000000003",
  email: "rajesh.shrestha@pocomat.com",
  employee_id: "EMP0003",
  role: "employee",
  first_name: "Rajesh",
  last_name: "Shrestha",
};

// ── Mock Departments ──────────────────────────────────────────────────────────

const engDept = {
  id: "d0000000-0000-0000-0000-000000000001",
  name: "Engineering",
  code: "ENG",
};

const opsDept = {
  id: "d0000000-0000-0000-0000-000000000002",
  name: "Operations",
  code: "OPS",
};

// ── Initial Mock Data ─────────────────────────────────────────────────────────

const makeProject = (
  id: string,
  name: string,
  status: Project["status"],
  description: string,
  department: typeof engDept | null,
  startDate: string,
  endDate: string | null,
  activeMemberCount: number,
): Project => ({
  id,
  name,
  description,
  status,
  start_date: startDate,
  end_date: endDate,
  department,
  created_by: mockAdmin,
  active_member_count: activeMemberCount,
  created_at: "2026-01-10T09:00:00Z",
  updated_at: "2026-11-20T14:30:00Z",
});

export let mockProjects: Project[] = [
  makeProject(
    "20000000-0000-0000-0000-000000000001",
    "Pocomat HRMS",
    "active",
    "Human Resource Management System for Pocomat. Includes leave management, daily reports, project tracking, and employee profiles.",
    engDept,
    "2026-01-15",
    "2026-12-31",
    4,
  ),
  makeProject(
    "20000000-0000-0000-0000-000000000002",
    "Client Portal",
    "active",
    "Customer-facing portal for order tracking, invoicing, and support tickets.",
    engDept,
    "2026-03-01",
    "2026-06-30",
    3,
  ),
  makeProject(
    "20000000-0000-0000-0000-000000000003",
    "Mobile App",
    "planning",
    "Mobile application for iOS and Android platforms.",
    engDept,
    "2026-11-01",
    null,
    2,
  ),
  makeProject(
    "20000000-0000-0000-0000-000000000004",
    "Office Automation",
    "completed",
    "Automated office workflows including attendance, inventory, and procurement.",
    opsDept,
    "2025-06-01",
    "2025-12-31",
    0,
  ),
  makeProject(
    "20000000-0000-0000-0000-000000000005",
    "Infrastructure Upgrade",
    "on_hold",
    "Server migration and cloud infrastructure modernization project.",
    opsDept,
    "2026-08-01",
    null,
    1,
  ),
];

const makeMember = (
  id: string,
  projectId: string,
  user: ProjectUserSummary,
  role: "lead" | "member",
  joinedAt: string,
  leftAt: string | null = null,
): ProjectMember => ({
  id,
  project_id: projectId,
  user,
  role_in_project: role,
  joined_at: joinedAt,
  left_at: leftAt,
  is_active: leftAt === null,
  created_at: joinedAt,
  updated_at: leftAt || joinedAt,
});

export let mockProjectMembers: ProjectMember[] = [
  // Pocomat HRMS (4 active members)
  makeMember("m0001", "20000000-0000-0000-0000-000000000001", mockManager, "lead", "2026-01-15T10:00:00Z"),
  makeMember("m0002", "20000000-0000-0000-0000-000000000001", mockEmployee, "member", "2026-01-16T09:00:00Z"),
  makeMember("m0003", "20000000-0000-0000-0000-000000000001", mockColleague, "member", "2026-01-16T09:00:00Z"),
  makeMember("m0004", "20000000-0000-0000-0000-000000000001", mockAdmin, "member", "2026-01-15T10:00:00Z"),

  // Client Portal (3 active members)
  makeMember("m0005", "20000000-0000-0000-0000-000000000002", mockEmployee, "lead", "2026-03-01T10:00:00Z"),
  makeMember("m0006", "20000000-0000-0000-0000-000000000002", mockColleague, "member", "2026-03-02T09:00:00Z"),
  makeMember("m0007", "20000000-0000-0000-0000-000000000002", mockManager, "member", "2026-03-02T09:00:00Z"),

  // Mobile App (2 active members)
  makeMember("m0008", "20000000-0000-0000-0000-000000000003", mockColleague, "lead", "2026-11-01T10:00:00Z"),
  makeMember("m0009", "20000000-0000-0000-0000-000000000003", mockEmployee, "member", "2026-11-05T09:00:00Z"),

  // Office Automation (1 past member)
  makeMember("m0010", "20000000-0000-0000-0000-000000000004", mockManager, "lead", "2025-06-01T10:00:00Z", "2025-12-31T17:00:00Z"),

  // Infrastructure Upgrade (1 active member)
  makeMember("m0011", "20000000-0000-0000-0000-000000000005", mockAdmin, "lead", "2026-08-01T10:00:00Z"),
];

// ── localStorage Helpers ──────────────────────────────────────────────────────

function loadProjects() {
  if (typeof window === "undefined") return;
  try {
    const saved = localStorage.getItem(STORAGE_KEY_PROJECTS);
    if (saved) mockProjects = JSON.parse(saved);
  } catch {
    // Ignore unreadable storage
  }
}

function saveProjects() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(mockProjects));
  } catch {
    // Storage unavailable
  }
}

function loadMembers() {
  if (typeof window === "undefined") return;
  try {
    const saved = localStorage.getItem(STORAGE_KEY_MEMBERS);
    if (saved) mockProjectMembers = JSON.parse(saved);
  } catch {
    // Ignore unreadable storage
  }
}

function saveMembers() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY_MEMBERS, JSON.stringify(mockProjectMembers));
  } catch {
    // Storage unavailable
  }
}

// Simulates network delay, then picks up the latest saved data
const delay = async (ms = 300) => {
  await new Promise<void>((resolve) => setTimeout(resolve, ms));
  loadProjects();
  loadMembers();
};

// ── Filter & Pagination Helpers ───────────────────────────────────────────────

function filterProjects(projects: Project[], filters: ProjectFilterParams = {}): Project[] {
  const { status, department, search } = filters;
  return projects.filter(
    (p) =>
      (!status || p.status === status) &&
      (!department || p.department?.id === department) &&
      (!search || p.name.toLowerCase().includes(search.toLowerCase())),
  );
}

function paginateProjects(projects: Project[], filters: ProjectFilterParams = {}): PaginatedProjects {
  const { page = 1, page_size = 10 } = filters;
  const filtered = filterProjects(projects, filters);
  const start = (page - 1) * page_size;
  return {
    count: filtered.length,
    next: null,
    previous: null,
    results: filtered.slice(start, start + page_size),
  };
}

function filterMembers(members: ProjectMember[], filters: ProjectMemberFilterParams = {}): ProjectMember[] {
  const { role_in_project, active_only } = filters;
  return members.filter(
    (m) =>
      (!role_in_project || m.role_in_project === role_in_project) &&
      (active_only === undefined || (active_only ? m.is_active : !m.is_active)),
  );
}

function paginateMembers(members: ProjectMember[], filters: ProjectMemberFilterParams = {}): PaginatedProjectMembers {
  const { page = 1, page_size = 10 } = filters;
  const filtered = filterMembers(members, filters);
  const start = (page - 1) * page_size;
  return {
    count: filtered.length,
    next: null,
    previous: null,
    results: filtered.slice(start, start + page_size),
  };
}

// ── Mock API ──────────────────────────────────────────────────────────────────

export const mockProjectApi = {
  async getProjects(filters?: ProjectFilterParams): Promise<PaginatedProjects> {
    await delay();
    return paginateProjects(mockProjects, filters);
  },

  async getProject(id: string): Promise<Project> {
    await delay();
    const project = mockProjects.find((p) => p.id === id);
    if (!project) throw new Error("Project not found");
    return project;
  },

  async createProject(payload: CreateProjectPayload): Promise<Project> {
    await delay();
    const newProject: Project = {
      id: `proj-${Date.now()}`,
      name: payload.name,
      description: payload.description || "",
      status: payload.status || "planning",
      start_date: payload.start_date || new Date().toISOString().split("T")[0],
      end_date: payload.end_date || null,
      department: payload.department_id ? engDept : null, // Simplified: use eng dept if provided
      created_by: mockAdmin,
      active_member_count: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    mockProjects = [newProject, ...mockProjects];
    saveProjects();
    return newProject;
  },

  async updateProject(id: string, payload: UpdateProjectPayload): Promise<Project> {
    await delay();
    const index = mockProjects.findIndex((p) => p.id === id);
    if (index === -1) throw new Error("Project not found");

    const updated: Project = {
      ...mockProjects[index],
      ...payload,
      updated_at: new Date().toISOString(),
    };
    mockProjects[index] = updated;
    saveProjects();
    return updated;
  },

  async getMyProjects(filters?: ProjectFilterParams): Promise<PaginatedMyProjects> {
    await delay();
    // Return projects where mockEmployee is an active member
    const myMemberships = mockProjectMembers.filter(
      (m) => m.user.id === mockEmployee.id && m.is_active,
    );
    const myProjectIds = new Set(myMemberships.map((m) => m.project_id));
    const myProjects = mockProjects.filter((p) => myProjectIds.has(p.id));

    // Convert to MyProject format
    const myProjectsWithRoles: MyProject[] = myProjects.map((p) => {
      const membership = myMemberships.find((m) => m.project_id === p.id);
      return {
        ...p,
        my_role_in_project: membership?.role_in_project || null,
        my_joined_at: membership?.joined_at || null,
      };
    });

    // Filter manually since filterProjects expects Project[]
    const filtered = myProjectsWithRoles.filter(
      (p) =>
        (!filters?.status || p.status === filters.status) &&
        (!filters?.department || p.department?.id === filters.department) &&
        (!filters?.search || p.name.toLowerCase().includes(filters.search.toLowerCase())),
    );
    const { page = 1, page_size = 10 } = filters || {};
    const start = (page - 1) * page_size;

    return {
      count: filtered.length,
      next: null,
      previous: null,
      results: filtered.slice(start, start + page_size),
    };
  },

  async getProjectMembers(projectId: string, filters?: ProjectMemberFilterParams): Promise<PaginatedProjectMembers> {
    await delay();
    const projectMembers = mockProjectMembers.filter((m) => m.project_id === projectId);
    return paginateMembers(projectMembers, filters);
  },

  async addProjectMember(projectId: string, payload: AddProjectMemberPayload): Promise<ProjectMember> {
    await delay();
    const newMember: ProjectMember = {
      id: `mem-${Date.now()}`,
      project_id: projectId,
      user: mockEmployee, // Simplified: always add mockEmployee
      role_in_project: payload.role_in_project || "member",
      joined_at: new Date().toISOString(),
      left_at: null,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    mockProjectMembers = [...mockProjectMembers, newMember];
    saveMembers();

    // Update project active_member_count
    const projectIndex = mockProjects.findIndex((p) => p.id === projectId);
    if (projectIndex !== -1) {
      mockProjects[projectIndex].active_member_count += 1;
      saveProjects();
    }

    return newMember;
  },

  async removeProjectMember(projectId: string, userId: string): Promise<ProjectMember> {
    await delay();
    const member = mockProjectMembers.find((m) => m.project_id === projectId && m.user.id === userId && m.is_active);
    if (!member) throw new Error("Active membership not found");

    const updated: ProjectMember = {
      ...member,
      left_at: new Date().toISOString(),
      is_active: false,
      updated_at: new Date().toISOString(),
    };

    mockProjectMembers = mockProjectMembers.map((m) => (m.id === member.id ? updated : m));
    saveMembers();

    // Update project active_member_count
    const projectIndex = mockProjects.findIndex((p) => p.id === projectId);
    if (projectIndex !== -1) {
      mockProjects[projectIndex].active_member_count = Math.max(
        0,
        mockProjects[projectIndex].active_member_count - 1,
      );
      saveProjects();
    }

    return updated;
  },
};

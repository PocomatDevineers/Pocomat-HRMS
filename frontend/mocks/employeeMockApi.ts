import type {
  Employee,
  Department,
  PaginatedEmployees,
  CreateEmployeePayload,
  UpdateEmployeePayload,
  CreateDepartmentPayload,
  UpdateDepartmentPayload,
} from "@/types/employee";

// ─── Mock Departments ─────────────────────────────────────────────────────────

export const mockDepartments: Department[] = [
  {
    id: "dept-001",
    name: "Engineering",
    code: "ENG",
    description: "Build amazing products and solutions",
    is_active: true,
    archived_at: null,
    active_member_count: 12,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
  },
  {
    id: "dept-002",
    name: "Design",
    code: "DES",
    description: "Create beautiful experiences",
    is_active: true,
    archived_at: null,
    active_member_count: 8,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
  },
  {
    id: "dept-003",
    name: "Marketing",
    code: "MKT",
    description: "Grow our brand",
    is_active: true,
    archived_at: null,
    active_member_count: 10,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
  },
  {
    id: "dept-004",
    name: "HR",
    code: "HR",
    description: "People, Culture, Growth",
    is_active: true,
    archived_at: null,
    active_member_count: 6,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
  },
  {
    id: "dept-005",
    name: "Finance",
    code: "FIN",
    description: "Managing company finances",
    is_active: true,
    archived_at: null,
    active_member_count: 7,
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
  },
];

// ─── Mock Employees ───────────────────────────────────────────────────────────

export const mockEmployees: Employee[] = [
  {
    id: "user-001",
    email: "rajesh.kumar@pocomat.com",
    employee_id: "EMP001",
    role: "employee",
    is_active: true,
    must_change_password: false,
    last_login: "2026-11-22T09:00:00Z",
    created_at: "2024-01-15T00:00:00Z",
    updated_at: "2024-01-15T00:00:00Z",
    profile: {
      first_name: "Rajesh",
      last_name: "Kumar",
      phone: "9800000001",
      designation: "Senior Developer",
      join_date: "2024-01-15",
      end_date: null,
      notes: "",
    },
    departments: [
      {
        id: "mem-001",
        department_id: "dept-001",
        department_name: "Engineering",
        department_code: "ENG",
        is_manager: true,
        start_date: "2024-01-15",
        end_date: null,
      },
    ],
  },
  {
    id: "user-002",
    email: "priya.mehta@pocomat.com",
    employee_id: "EMP002",
    role: "employee",
    is_active: true,
    must_change_password: false,
    last_login: "2026-11-22T10:00:00Z",
    created_at: "2024-02-01T00:00:00Z",
    updated_at: "2024-02-01T00:00:00Z",
    profile: {
      first_name: "Priya",
      last_name: "Mehta",
      phone: "9800000002",
      designation: "Design Lead",
      join_date: "2024-02-01",
      end_date: null,
      notes: "",
    },
    departments: [
      {
        id: "mem-002",
        department_id: "dept-002",
        department_name: "Design",
        department_code: "DES",
        is_manager: true,
        start_date: "2024-02-01",
        end_date: null,
      },
    ],
  },
  {
    id: "user-003",
    email: "amit.sharma@pocomat.com",
    employee_id: "EMP003",
    role: "employee",
    is_active: true,
    must_change_password: false,
    last_login: "2026-11-21T08:00:00Z",
    created_at: "2024-03-01T00:00:00Z",
    updated_at: "2024-03-01T00:00:00Z",
    profile: {
      first_name: "Amit",
      last_name: "Sharma",
      phone: "9800000003",
      designation: "Marketing Manager",
      join_date: "2024-03-01",
      end_date: null,
      notes: "",
    },
    departments: [
      {
        id: "mem-003",
        department_id: "dept-003",
        department_name: "Marketing",
        department_code: "MKT",
        is_manager: true,
        start_date: "2024-03-01",
        end_date: null,
      },
    ],
  },
  {
    id: "user-004",
    email: "neha.verma@pocomat.com",
    employee_id: "EMP004",
    role: "admin",
    is_active: true,
    must_change_password: false,
    last_login: "2026-11-23T07:00:00Z",
    created_at: "2024-01-01T00:00:00Z",
    updated_at: "2024-01-01T00:00:00Z",
    profile: {
      first_name: "Neha",
      last_name: "Verma",
      phone: "9800000004",
      designation: "HR Manager",
      join_date: "2024-01-01",
      end_date: null,
      notes: "",
    },
    departments: [
      {
        id: "mem-004",
        department_id: "dept-004",
        department_name: "HR",
        department_code: "HR",
        is_manager: true,
        start_date: "2024-01-01",
        end_date: null,
      },
    ],
  },
  {
    id: "user-005",
    email: "suresh.nair@pocomat.com",
    employee_id: "EMP005",
    role: "employee",
    is_active: true,
    must_change_password: false,
    last_login: "2026-11-20T11:00:00Z",
    created_at: "2024-04-01T00:00:00Z",
    updated_at: "2024-04-01T00:00:00Z",
    profile: {
      first_name: "Suresh",
      last_name: "Nair",
      phone: "9800000005",
      designation: "Finance Analyst",
      join_date: "2024-04-01",
      end_date: null,
      notes: "",
    },
    departments: [
      {
        id: "mem-005",
        department_id: "dept-005",
        department_name: "Finance",
        department_code: "FIN",
        is_manager: false,
        start_date: "2024-04-01",
        end_date: null,
      },
    ],
  },
  {
    id: "user-006",
    email: "sneha.sharma@pocomat.com",
    employee_id: "EMP006",
    role: "employee",
    is_active: false,
    must_change_password: false,
    last_login: "2026-10-01T09:00:00Z",
    created_at: "2024-05-01T00:00:00Z",
    updated_at: "2024-05-01T00:00:00Z",
    profile: {
      first_name: "Sneha",
      last_name: "Sharma",
      phone: "9800000006",
      designation: "Frontend Developer",
      join_date: "2024-05-01",
      end_date: null,
      notes: "",
    },
    departments: [
      {
        id: "mem-006",
        department_id: "dept-001",
        department_name: "Engineering",
        department_code: "ENG",
        is_manager: false,
        start_date: "2024-05-01",
        end_date: null,
      },
    ],
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

const delay = (ms = 300) => new Promise((res) => setTimeout(res, ms));

// ─── Employee API functions ───────────────────────────────────────────────────

export async function getEmployees(params?: {
  search?: string;
  department?: string;
  is_active?: boolean;
}): Promise<PaginatedEmployees> {
  await delay();
  let results = [...mockEmployees];

  if (params?.search) {
    const q = params.search.toLowerCase();
    results = results.filter(
      (e) =>
        e.profile?.first_name.toLowerCase().includes(q) ||
        e.profile?.last_name.toLowerCase().includes(q) ||
        e.employee_id.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q)
    );
  }

  if (params?.department) {
    results = results.filter((e) =>
      e.departments.some(
        (d) => d.department_name === params.department && d.end_date === null
      )
    );
  }

  if (params?.is_active !== undefined) {
    results = results.filter((e) => e.is_active === params.is_active);
  }

  return { count: results.length, next: null, previous: null, results };
}

export async function getEmployeeById(id: string): Promise<Employee | null> {
  await delay();
  return mockEmployees.find((e) => e.id === id) ?? null;
}

export async function createEmployee(
  payload: CreateEmployeePayload
): Promise<{ user: Employee; temporary_password: string }> {
  await delay(500);

  const newEmployee: Employee = {
    id: `user-${Date.now()}`,
    email: payload.email ??
      `${payload.first_name.toLowerCase()}.${payload.last_name.toLowerCase()}@pocomat.com`,
    employee_id: payload.employee_id ??
      `EMP${String(mockEmployees.length + 1).padStart(3, "0")}`,
    role: payload.role ?? "employee",
    is_active: true,
    must_change_password: true,
    last_login: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    profile: {
      first_name: payload.first_name,
      last_name: payload.last_name,
      phone: payload.phone ?? "",
      designation: payload.designation ?? "",
      join_date: payload.join_date ?? new Date().toISOString().split("T")[0],
      end_date: payload.end_date ?? null,
      notes: payload.notes ?? "",
    },
    departments: [],
  };

  mockEmployees.push(newEmployee);

  // Backend returns a temporary password once on creation
  return { user: newEmployee, temporary_password: "Temp@1234" };
}

export async function updateEmployee(
  id: string,
  payload: UpdateEmployeePayload
): Promise<Employee | null> {
  await delay(400);

  const index = mockEmployees.findIndex((e) => e.id === id);
  if (index === -1) return null;

  const existing = mockEmployees[index];
  const updated: Employee = {
    ...existing,
    email: payload.email ?? existing.email,
    role: payload.role ?? existing.role,
    updated_at: new Date().toISOString(),
    profile: existing.profile
      ? {
          ...existing.profile,
          first_name: payload.first_name ?? existing.profile.first_name,
          last_name: payload.last_name ?? existing.profile.last_name,
          phone: payload.phone ?? existing.profile.phone,
          designation: payload.designation ?? existing.profile.designation,
          join_date: payload.join_date ?? existing.profile.join_date,
          end_date: payload.end_date ?? existing.profile.end_date,
          notes: payload.notes ?? existing.profile.notes,
        }
      : null,
  };

  mockEmployees[index] = updated;
  return updated;
}

export async function deactivateEmployee(id: string): Promise<boolean> {
  await delay(300);
  const index = mockEmployees.findIndex((e) => e.id === id);
  if (index === -1) return false;
  mockEmployees[index] = { ...mockEmployees[index], is_active: false };
  return true;
}

export async function activateEmployee(id: string): Promise<boolean> {
  await delay(300);
  const index = mockEmployees.findIndex((e) => e.id === id);
  if (index === -1) return false;
  mockEmployees[index] = { ...mockEmployees[index], is_active: true };
  return true;
}

// ─── Department API functions ─────────────────────────────────────────────────

export async function getDepartments(): Promise<Department[]> {
  await delay();
  return [...mockDepartments];
}

export async function getDepartmentById(id: string): Promise<Department | null> {
  await delay();
  return mockDepartments.find((d) => d.id === id) ?? null;
}

export async function createDepartment(
  payload: CreateDepartmentPayload
): Promise<Department> {
  await delay(400);

  const newDept: Department = {
    id: `dept-${Date.now()}`,
    name: payload.name,
    code: payload.code.toUpperCase(),
    description: payload.description ?? "",
    is_active: true,
    archived_at: null,
    active_member_count: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  mockDepartments.push(newDept);
  return newDept;
}

export async function updateDepartment(
  id: string,
  payload: UpdateDepartmentPayload
): Promise<Department | null> {
  await delay(400);

  const index = mockDepartments.findIndex((d) => d.id === id);
  if (index === -1) return null;

  const updated: Department = {
    ...mockDepartments[index],
    name: payload.name ?? mockDepartments[index].name,
    code: payload.code?.toUpperCase() ?? mockDepartments[index].code,
    description: payload.description ?? mockDepartments[index].description,
    updated_at: new Date().toISOString(),
  };

  mockDepartments[index] = updated;
  return updated;
}

export async function archiveDepartment(id: string): Promise<boolean> {
  await delay(300);
  const index = mockDepartments.findIndex((d) => d.id === id);
  if (index === -1) return false;
  mockDepartments[index] = {
    ...mockDepartments[index],
    is_active: false,
    archived_at: new Date().toISOString(),
  };
  return true;
}

export function getDepartmentMembers(departmentId: string): Employee[] {
  return mockEmployees.filter((e) =>
    e.departments.some(
      (d) => d.department_id === departmentId && d.end_date === null
    )
  );
}

export function getDepartmentHead(departmentId: string): Employee | null {
  return (
    mockEmployees.find((e) =>
      e.departments.some(
        (d) =>
          d.department_id === departmentId &&
          d.is_manager === true &&
          d.end_date === null
      )
    ) ?? null
  );
}

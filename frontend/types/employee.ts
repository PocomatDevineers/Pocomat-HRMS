export type UserRole = "admin" | "employee" | "intern" | "student";

export type EmployeeProfile = {
  first_name: string;
  last_name: string;
  phone: string;
  designation: string;
  join_date: string;
  end_date: string | null;
  notes: string;
};

export type DepartmentMembership = {
  id: string;
  department_id: string;
  department_name: string;
  department_code: string;
  is_manager: boolean;
  start_date: string;
  end_date: string | null;
};

export type Employee = {
  id: string;
  email: string;
  employee_id: string;
  role: UserRole;
  is_active: boolean;
  must_change_password: boolean;
  last_login: string | null;
  created_at: string;
  updated_at: string;
  profile: EmployeeProfile | null;
  departments: DepartmentMembership[];
};

export type CreateEmployeePayload = {
  first_name: string;
  last_name: string;
  email?: string;
  employee_id?: string;
  role?: UserRole;
  phone?: string;
  designation?: string;
  join_date?: string;
  end_date?: string | null;
  notes?: string;
};

export type UpdateEmployeePayload = {
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: UserRole;
  phone?: string;
  designation?: string;
  join_date?: string;
  end_date?: string | null;
  notes?: string;
  reason?: string;
};

export type PaginatedEmployees = {
  count: number;
  next: string | null;
  previous: string | null;
  results: Employee[];
};

export type Department = {
  id: string;
  name: string;
  code: string;
  description: string;
  is_active: boolean;
  archived_at: string | null;
  active_member_count: number;
  created_at: string;
  updated_at: string;
};

export type CreateDepartmentPayload = {
  name: string;
  code: string;
  description?: string;
};

export type UpdateDepartmentPayload = {
  name?: string;
  code?: string;
  description?: string;
};

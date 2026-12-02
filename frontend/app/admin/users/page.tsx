"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, Plus, Search, UserCheck, UserMinus, Users } from "lucide-react";
import { toast } from "sonner";
import AddEmployeeModal from "@/components/employee/AddEmployeeModal";
import EditEmployeeModal from "@/components/employee/EditEmployeeModal";
import EmployeeDetail from "@/components/employee/EmployeeDetails";
import { ErrorState } from "@/components/shared/ErrorState";
import { isMockMode } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errorHelpers";
import {
  activateEmployee,
  deactivateEmployee,
  getDepartments as getMockDepartments,
  getEmployees as getMockEmployees,
} from "@/mocks/employeeMockApi";
import { departmentService } from "@/services/departmentService";
import { userService } from "@/services/userService";
import type { Department, Employee } from "@/types/employee";

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  color,
}: {
  label: string;
  value: number;
  sub?: string;
  icon: React.ElementType;
  color: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-xl border-2 border-[#34B27B] bg-card p-4 shadow-sm transition-shadow hover:shadow-md">
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${color}`}>
        <Icon size={18} />
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-xl font-bold text-foreground">{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
}

async function fetchAllUsers(): Promise<Employee[]> {
  if (isMockMode()) {
    const res = await getMockEmployees();
    return res.results;
  }
  const all: Employee[] = [];
  let page = 1;
  while (true) {
    const res = await userService.getUsers({ page, page_size: 100 });
    all.push(...(res.results as Employee[]));
    if (!res.next) break;
    page += 1;
  }
  return all;
}

async function fetchAllDepartments(): Promise<Department[]> {
  if (isMockMode()) {
    return getMockDepartments();
  }
  const all: Department[] = [];
  let page = 1;
  while (true) {
    const res = await departmentService.getDepartments({ page, page_size: 100 });
    all.push(...res.results);
    if (!res.next) break;
    page += 1;
  }
  return all;
}

export default function EmployeeDirectoryPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [editEmployee, setEditEmployee] = useState<Employee | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState<Employee | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [empList, deptList] = await Promise.all([fetchAllUsers(), fetchAllDepartments()]);
      setEmployees(empList);
      setDepartments(deptList);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filtered = employees.filter((emp) => {
    const fullName =
      `${emp.profile?.first_name ?? ""} ${emp.profile?.last_name ?? ""}`.toLowerCase();
    const q = search.toLowerCase();
    const matchesSearch =
      fullName.includes(q) ||
      emp.employee_id.toLowerCase().includes(q) ||
      emp.email.toLowerCase().includes(q) ||
      (emp.profile?.designation?.toLowerCase().includes(q) ?? false);

    const matchesDept =
      deptFilter === "all" ||
      emp.departments.some((d) => d.department_name === deptFilter && d.end_date === null);

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && emp.is_active) ||
      (statusFilter === "inactive" && !emp.is_active);

    return matchesSearch && matchesDept && matchesStatus;
  });

  const totalEmployees = employees.length;
  const activeEmployees = employees.filter((e) => e.is_active).length;
  const inactiveEmployees = employees.filter((e) => !e.is_active).length;
  const totalDepartments = departments.length;

  async function handleDeactivate(employee: Employee) {
    setActionLoading(true);
    try {
      if (isMockMode()) {
        await deactivateEmployee(employee.id);
        setEmployees((prev) =>
          prev.map((e) => (e.id === employee.id ? { ...e, is_active: false } : e)),
        );
      } else {
        const updated = (await userService.deactivateUser(employee.id)) as Employee;
        setEmployees((prev) => prev.map((e) => (e.id === employee.id ? updated : e)));
      }
      toast.success("User deactivated");
      setConfirmDeactivate(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleActivate(employee: Employee) {
    setActionLoading(true);
    try {
      if (isMockMode()) {
        await activateEmployee(employee.id);
        setEmployees((prev) =>
          prev.map((e) => (e.id === employee.id ? { ...e, is_active: true } : e)),
        );
      } else {
        const updated = (await userService.activateUser(employee.id)) as Employee;
        setEmployees((prev) => prev.map((e) => (e.id === employee.id ? updated : e)));
      }
      toast.success("User activated");
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
        Loading employees...
      </div>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadAll} />;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div>
        <h1 className="text-2xl font-bold text-foreground">User & Employee Directory</h1>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Total Users"
          value={totalEmployees}
          icon={Users}
          color="bg-blue-100 text-blue-600"
        />
        <StatCard
          label="Active"
          value={activeEmployees}
          sub={
            totalEmployees > 0
              ? `${Math.round((activeEmployees / totalEmployees) * 100)}% of total`
              : undefined
          }
          icon={UserCheck}
          color="bg-emerald-100 text-emerald-600"
        />
        <StatCard
          label="Inactive"
          value={inactiveEmployees}
          icon={UserMinus}
          color="bg-orange-100 text-orange-600"
        />
        <StatCard
          label="Departments"
          value={totalDepartments}
          sub="Active & archived"
          icon={Building2}
          color="bg-purple-100 text-purple-600"
        />
      </div>

      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-sm flex-1">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="text"
            placeholder="Search by name, ID, position or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="all">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.name}>
              {d.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <button
          onClick={() => setAddModalOpen(true)}
          className="ml-auto flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Plus size={15} />
          Add Employee
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/50">
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Employee
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Employee ID
              </th>
              <th className="hidden px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground md:table-cell">
                Department
              </th>
              <th className="hidden px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground lg:table-cell">
                Position
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Status
              </th>
              <th className="hidden px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground lg:table-cell">
                Join Date
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-16 text-center text-muted-foreground">
                  No employees found.
                </td>
              </tr>
            ) : (
              filtered.map((emp) => (
                <EmployeeRow
                  key={emp.id}
                  employee={emp}
                  onSelect={() => setSelectedEmployee(emp)}
                  onEdit={() => setEditEmployee(emp)}
                  onDeactivate={() => setConfirmDeactivate(emp)}
                  onActivate={() => handleActivate(emp)}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {tempPassword ? (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm rounded-xl border border-border bg-card p-4 shadow-lg">
          <p className="mb-1 text-sm font-semibold text-foreground">Temporary Password Ready</p>
          <p className="mb-2 text-xs text-muted-foreground">
            Share this one-time password with the user. They must change it on login.
          </p>
          <div className="flex items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2">
            <code className="font-mono text-sm text-foreground">{tempPassword}</code>
            <button
              onClick={() => setTempPassword(null)}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Dismiss
            </button>
          </div>
        </div>
      ) : null}

      <AddEmployeeModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onSuccess={(pwd) => {
          setTempPassword(pwd);
          loadAll();
        }}
      />

      <EditEmployeeModal
        employee={editEmployee}
        open={editEmployee !== null}
        onClose={() => setEditEmployee(null)}
        onSuccess={(updated) => {
          setEmployees((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
          setEditEmployee(null);
        }}
      />

      {confirmDeactivate ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20">
          <div className="mx-4 w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-xl">
            <h3 className="mb-2 text-sm font-semibold text-foreground">Deactivate Employee</h3>
            <p className="mb-4 text-sm text-muted-foreground">
              Are you sure you want to deactivate{" "}
              <span className="font-medium text-foreground">
                {confirmDeactivate.profile?.first_name} {confirmDeactivate.profile?.last_name}
              </span>
              ? They will lose access to the system.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setConfirmDeactivate(null)}
                className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeactivate(confirmDeactivate)}
                disabled={actionLoading}
                className="rounded-lg bg-red-500 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-600 disabled:opacity-50"
              >
                {actionLoading ? "Deactivating..." : "Yes, Deactivate"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <EmployeeDetail
        employee={selectedEmployee}
        open={selectedEmployee !== null}
        onClose={() => setSelectedEmployee(null)}
        onTempPassword={(pwd) => setTempPassword(pwd)}
      />
    </div>
  );
}

function EmployeeRow({
  employee,
  onSelect,
  onEdit,
  onDeactivate,
  onActivate,
}: {
  employee: Employee;
  onSelect: () => void;
  onEdit: () => void;
  onDeactivate: () => void;
  onActivate: () => void;
}) {
  const firstName = employee.profile?.first_name ?? "";
  const lastName = employee.profile?.last_name ?? "";
  const initials = `${firstName[0] ?? ""}${lastName[0] ?? ""}`.toUpperCase() || "U";
  const department = employee.departments.find((d) => d.end_date === null);
  const joinDate = employee.profile?.join_date
    ? new Date(employee.profile.join_date).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

  return (
    <tr
      onClick={onSelect}
      className="cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-muted/30"
    >
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            {initials}
          </div>
          <div>
            <p className="font-medium text-foreground">
              {firstName} {lastName}
            </p>
            <p className="text-xs text-muted-foreground">{employee.email}</p>
          </div>
        </div>
      </td>
      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{employee.employee_id}</td>
      <td className="hidden px-4 py-3 md:table-cell">
        {department ? (
          <span className="inline-flex items-center rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
            {department.department_name}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
      </td>
      <td className="hidden px-4 py-3 text-xs text-muted-foreground lg:table-cell">
        {employee.profile?.designation || "—"}
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
            employee.is_active ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-600"
          }`}
        >
          {employee.is_active ? "Active" : "Inactive"}
        </span>
      </td>
      <td className="hidden px-4 py-3 text-xs text-muted-foreground lg:table-cell">{joinDate}</td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
            }}
            className="rounded border border-border px-2 py-1 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary"
          >
            View
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="rounded border border-border px-2 py-1 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-primary"
          >
            Edit
          </button>
          {employee.is_active ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDeactivate();
              }}
              className="rounded border border-red-200 px-2 py-1 text-xs text-red-500 transition-colors hover:border-red-400 hover:text-red-600"
            >
              Deactivate
            </button>
          ) : (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onActivate();
              }}
              className="rounded border border-emerald-200 px-2 py-1 text-xs text-emerald-600 transition-colors hover:border-emerald-400 hover:text-emerald-700"
            >
              Activate
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

"use client";
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Plus, Users, UserCheck, UserMinus, Building2 } from "lucide-react";
import {
  getEmployees,
  getDepartments,
  deactivateEmployee,
  activateEmployee,
} from "@/mocks/employeeMockApi";
import type { Employee, Department } from "@/types/employee";
import AddEmployeeModal from "@/components/employee/AddEmployeeModal";
import EditEmployeeModal from "@/components/employee/EditEmployeeModal";
import EmployeeDetail from "@/components/employee/EmployeeDetails";
import { getAuth } from "@/lib/auth";

// ΓöÇΓöÇΓöÇ Stat Card ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ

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
    <div className="bg-card border-2 border-[#34B27B] rounded-xl p-4 flex items-center gap-4 shadow-sm hover:shadow-md transition-shadow">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${color}`}>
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

// ΓöÇΓöÇΓöÇ Main Page ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ

export default function EmployeeDirectoryPage() {
  const router = useRouter();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [editEmployee, setEditEmployee] = useState<Employee | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState<Employee | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    async function load() {
      // Check auth ΓÇö redirect if not admin
      const auth = getAuth();
      if (!auth) {
        router.push("/login");
        return;
      }
      if (auth.role !== "admin") {
        router.push("/employee/profile");
        return;
      }

      const [empData, deptData] = await Promise.all([
        getEmployees(),
        getDepartments(),
      ]);
      setEmployees(empData.results);
      setDepartments(deptData);
      setLoading(false);
    }
    load();
  }, [router]);

  const filtered = employees.filter((emp) => {
    const fullName = `${emp.profile?.first_name ?? ""} ${emp.profile?.last_name ?? ""}`.toLowerCase();
    const matchesSearch =
      fullName.includes(search.toLowerCase()) ||
      emp.employee_id.toLowerCase().includes(search.toLowerCase()) ||
      emp.email.toLowerCase().includes(search.toLowerCase()) ||
      (emp.profile?.designation?.toLowerCase().includes(search.toLowerCase()) ?? false);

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
    await deactivateEmployee(employee.id);
    setEmployees((prev) =>
      prev.map((e) => (e.id === employee.id ? { ...e, is_active: false } : e))
    );
    setConfirmDeactivate(null);
    setActionLoading(false);
  }

  async function handleActivate(employee: Employee) {
    setActionLoading(true);
    await activateEmployee(employee.id);
    setEmployees((prev) =>
      prev.map((e) => (e.id === employee.id ? { ...e, is_active: true } : e))
    );
    setActionLoading(false);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
        Loading employees...
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 space-y-6">

      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">Employee Directory</h1>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Employees"
          value={totalEmployees}
          icon={Users}
          color="bg-blue-100 text-blue-600"
        />
        <StatCard
          label="Active Employees"
          value={activeEmployees}
          sub={`${Math.round((activeEmployees / totalEmployees) * 100)}% of total`}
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
          sub="Distinct departments"
          icon={Building2}
          color="bg-purple-100 text-purple-600"
        />
      </div>

      {/* Search + filters + add button */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <div className="relative flex-1 max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by name, ID, position or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="text-sm border border-border rounded-lg px-3 py-2 bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="all">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.name}>{d.name}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-sm border border-border rounded-lg px-3 py-2 bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>

        <button
          onClick={() => setAddModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors ml-auto"
        >
          <Plus size={15} />
          Add Employee
        </button>
      </div>

      {/* Employee table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/50">
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Employee</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Employee ID</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden md:table-cell">Department</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden lg:table-cell">Position</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Status</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide hidden lg:table-cell">Join Date</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-16 text-muted-foreground">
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

      {/* Temp password notification */}
      {tempPassword && (
        <div className="fixed bottom-6 right-6 bg-card border border-border rounded-xl shadow-lg p-4 max-w-sm z-50">
          <p className="text-sm font-semibold text-foreground mb-1">Employee Created Γ£ô</p>
          <p className="text-xs text-muted-foreground mb-2">
            Share this temporary password with the employee. It will only be shown once.
          </p>
          <div className="flex items-center justify-between gap-2 bg-muted rounded-lg px-3 py-2">
            <code className="text-sm font-mono text-foreground">{tempPassword}</code>
            <button
              onClick={() => setTempPassword(null)}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Add Employee Modal */}
      <AddEmployeeModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onSuccess={(pwd) => {
          setTempPassword(pwd);
          getEmployees().then((data) => setEmployees(data.results));
        }}
      />

      {/* Edit Employee Modal */}
      <EditEmployeeModal
        employee={editEmployee}
        open={editEmployee !== null}
        onClose={() => setEditEmployee(null)}
        onSuccess={(updated) => {
          setEmployees((prev) =>
            prev.map((e) => (e.id === updated.id ? updated : e))
          );
          setEditEmployee(null);
        }}
      />

      {/* Deactivate Confirmation Dialog */}
      {confirmDeactivate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20">
          <div className="bg-card border border-border rounded-xl shadow-xl p-6 max-w-sm w-full mx-4">
            <h3 className="text-sm font-semibold text-foreground mb-2">
              Deactivate Employee
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              Are you sure you want to deactivate{" "}
              <span className="font-medium text-foreground">
                {confirmDeactivate.profile?.first_name}{" "}
                {confirmDeactivate.profile?.last_name}
              </span>
              ? They will lose access to the system.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setConfirmDeactivate(null)}
                className="px-4 py-2 text-sm font-medium text-muted-foreground border border-border rounded-lg hover:bg-muted transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeactivate(confirmDeactivate)}
                disabled={actionLoading}
                className="px-4 py-2 text-sm font-medium bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors disabled:opacity-50"
              >
                {actionLoading ? "Deactivating..." : "Yes, Deactivate"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Employee Detail Panel */}
      <EmployeeDetail
        employee={selectedEmployee}
        open={selectedEmployee !== null}
        onClose={() => setSelectedEmployee(null)}
      />

    </div>
  );
}

// ΓöÇΓöÇΓöÇ Employee Row ΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇΓöÇ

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
  const initials = `${firstName[0] ?? ""}${lastName[0] ?? ""}`.toUpperCase();
  const department = employee.departments.find((d) => d.end_date === null);
  const joinDate = employee.profile?.join_date
    ? new Date(employee.profile.join_date).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "ΓÇö";

  return (
    <tr
      onClick={onSelect}
      className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors cursor-pointer"
    >
      <td className="px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-xs font-semibold shrink-0">
            {initials}
          </div>
          <div>
            <p className="font-medium text-foreground">{firstName} {lastName}</p>
            <p className="text-xs text-muted-foreground">{employee.email}</p>
          </div>
        </div>
      </td>
      <td className="px-4 py-3 text-muted-foreground font-mono text-xs">
        {employee.employee_id}
      </td>
      <td className="px-4 py-3 hidden md:table-cell">
        {department ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-secondary text-secondary-foreground">
            {department.department_name}
          </span>
        ) : (
          <span className="text-muted-foreground text-xs">ΓÇö</span>
        )}
      </td>
      <td className="px-4 py-3 text-muted-foreground hidden lg:table-cell text-xs">
        {employee.profile?.designation || "ΓÇö"}
      </td>
      <td className="px-4 py-3">
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
          employee.is_active
            ? "bg-emerald-100 text-emerald-700"
            : "bg-red-100 text-red-600"
        }`}>
          {employee.is_active ? "Active" : "Inactive"}
        </span>
      </td>
      <td className="px-4 py-3 text-muted-foreground hidden lg:table-cell text-xs">
        {joinDate}
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => { e.stopPropagation(); onSelect(); }}
            className="text-xs text-muted-foreground hover:text-primary transition-colors px-2 py-1 rounded border border-border hover:border-primary"
          >
            View
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onEdit(); }}
            className="text-xs text-muted-foreground hover:text-primary transition-colors px-2 py-1 rounded border border-border hover:border-primary"
          >
            Edit
          </button>
          {employee.is_active ? (
            <button
              onClick={(e) => { e.stopPropagation(); onDeactivate(); }}
              className="text-xs text-red-500 hover:text-red-600 transition-colors px-2 py-1 rounded border border-red-200 hover:border-red-400"
            >
              Deactivate
            </button>
          ) : (
            <button
              onClick={(e) => { e.stopPropagation(); onActivate(); }}
              className="text-xs text-emerald-600 hover:text-emerald-700 transition-colors px-2 py-1 rounded border border-emerald-200 hover:border-emerald-400"
            >
              Activate
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

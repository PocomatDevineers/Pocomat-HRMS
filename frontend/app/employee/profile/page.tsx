"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Mail,
  Phone,
  Briefcase,
  Calendar,
  Building2,
  BadgeCheck,
  LogOut,
  Pencil,
} from "lucide-react";
import { getAuth, clearAuth } from "@/lib/auth";
import { getEmployeeById } from "@/mocks/employeeMockApi";
import type { Employee } from "@/types/employee";
import EditEmployeeModal from "@/components/employee/EditEmployeeModal";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getInitials(firstName: string, lastName: string) {
  return `${firstName[0] ?? ""}${lastName[0] ?? ""}`.toUpperCase();
}

function formatDate(dateStr: string | null | undefined) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// ─── Info Row ─────────────────────────────────────────────────────────────────

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3 py-3 border-b border-border last:border-0">
      <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0 mt-0.5">
        <Icon size={14} className="text-muted-foreground" />
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium text-foreground mt-0.5">{value || "—"}</p>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function EmployeeProfilePage() {
  const router = useRouter();
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);

  useEffect(() => {
    const auth = getAuth();

    // If not logged in redirect to login
    if (!auth) {
      router.push("/login");
      return;
    }

    // Load this employee's data
    getEmployeeById(auth.id).then((emp) => {
      setEmployee(emp);
      setLoading(false);
    });
  }, [router]);

  function handleLogout() {
    clearAuth();
    router.push("/login");
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen text-muted-foreground text-sm">
        Loading profile...
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="flex items-center justify-center min-h-screen text-muted-foreground text-sm">
        Profile not found.
      </div>
    );
  }

  const firstName = employee.profile?.first_name ?? "";
  const lastName = employee.profile?.last_name ?? "";
  const initials = getInitials(firstName, lastName);
  const department = employee.departments.find((d) => d.end_date === null);

  return (
    <div className="min-h-screen bg-background">

      {/* Top bar */}
      <header className="h-14 bg-card border-b border-border flex items-center justify-between px-6">
        <span className="text-xl font-bold text-foreground mx-auto">My Profile</span>
        <button
          onClick={handleLogout}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <LogOut size={15} />
          Logout
        </button>
      </header>

      <div className="max-w-2xl mx-auto py-8 px-4 space-y-4">

        {/* Profile card */}
        <div className="bg-card border-2 border-[#34B27B] rounded-xl p-6 shadow-sm">

          {/* Avatar + name + edit button */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-xl font-bold shrink-0">
                {initials}
              </div>
              <div>
                <h1 className="text-lg font-bold text-foreground">
                  {firstName} {lastName}
                </h1>
                <p className="text-sm text-muted-foreground">
                  {employee.profile?.designation || "No designation"}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {employee.email}
                </p>
              </div>
            </div>

            {/* Edit button */}
            <button
              onClick={() => setEditOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium border-2 border-[#34B27B] text-primary rounded-lg hover:bg-accent transition-colors shrink-0"
            >
              <Pencil size={12} />
              Edit Profile
            </button>
          </div>

          {/* Status badge */}
          <div className="mt-4">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${
              employee.is_active
                ? "bg-emerald-100 text-emerald-700"
                : "bg-red-100 text-red-600"
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${
                employee.is_active ? "bg-emerald-500" : "bg-red-500"
              }`} />
              {employee.is_active ? "Active" : "Inactive"}
            </span>
          </div>
        </div>

        {/* Personal Information */}
        <div className="bg-card border-2 border-[#34B27B] rounded-xl p-6 shadow-sm">
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
            Personal Information
          </h2>
          <InfoRow icon={Mail} label="Email" value={employee.email} />
          <InfoRow
            icon={Phone}
            label="Phone"
            value={employee.profile?.phone || "—"}
          />
        </div>

        {/* Employment Details */}
        <div className="bg-card border-2 border-[#34B27B] rounded-xl p-6 shadow-sm">
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
            Employment Details
          </h2>
          <InfoRow
            icon={BadgeCheck}
            label="Employee ID"
            value={employee.employee_id}
          />
          <InfoRow
            icon={Briefcase}
            label="Position"
            value={employee.profile?.designation || "—"}
          />
          <InfoRow
            icon={Building2}
            label="Department"
            value={department?.department_name || "—"}
          />
          <InfoRow
            icon={Calendar}
            label="Join Date"
            value={formatDate(employee.profile?.join_date)}
          />
          <InfoRow
            icon={BadgeCheck}
            label="Role"
            value={employee.role.charAt(0).toUpperCase() + employee.role.slice(1)}
          />
        </div>

        {/* Notes */}
        {employee.profile?.notes && (
          <div className="bg-card border-2 border-[#34B27B] rounded-xl p-6 shadow-sm">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              Notes
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {employee.profile.notes}
            </p>
          </div>
        )}

      </div>

      {/* Edit Modal */}
      <EditEmployeeModal
        employee={employee}
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSuccess={(updated) => {
          setEmployee(updated);
          setEditOpen(false);
        }}
      />

    </div>
  );
}

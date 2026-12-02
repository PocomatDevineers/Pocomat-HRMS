"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ErrorState } from "@/components/shared/ErrorState";
import { getErrorMessage } from "@/lib/errorHelpers";
import { departmentService } from "@/services/departmentService";
import type { Department, DepartmentMembership } from "@/types/department";

const AVATAR_BG = [
  "bg-primary",
  "bg-emerald-500",
  "bg-teal-600",
  "bg-green-700",
  "bg-emerald-700",
  "bg-teal-500",
  "bg-green-600",
];

function avatarBg(s: string) {
  let h = 0;
  for (const c of s) h = c.charCodeAt(0) + ((h << 5) - h);
  return AVATAR_BG[Math.abs(h) % AVATAR_BG.length];
}

function initials(a: string, b: string) {
  return `${a[0] ?? ""}${b[0] ?? ""}`.toUpperCase() || "U";
}

export default function EmployeeDepartmentMemberDetailPage() {
  const { id, memberId } = useParams<{ id: string; memberId: string }>();
  const [dept, setDept] = useState<Department | null>(null);
  const [membership, setMembership] = useState<DepartmentMembership | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id || !memberId) return;
    let active = true;
    async function load() {
      try {
        setLoading(true);
        setError(null);
        const [d, membersRes] = await Promise.all([
          departmentService.getDepartment(id),
          departmentService.getDepartmentMembers(id, { page_size: 100 }),
        ]);
        if (!active) return;
        setDept(d);
        const found = membersRes.results.find((m) => m.id === memberId) ?? null;
        if (!found) setError("Member not found in this department.");
        setMembership(found);
      } catch (err) {
        if (active) setError(getErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, memberId]);

  if (loading) {
    return <div className="p-6 text-sm text-muted-foreground">Loading member details...</div>;
  }

  if (error || !dept || !membership) {
    return (
      <div className="max-w-2xl p-6 md:p-8">
        <ErrorState message={error || "Member not found"} />
      </div>
    );
  }

  const u = membership.user;
  const bg = avatarBg(u.first_name || u.email);

  const details = [
    { label: "Employee ID", value: u.employee_id },
    { label: "Email", value: u.email },
    { label: "Role", value: u.role },
    { label: "Department", value: dept.name },
    { label: "Member Since", value: membership.start_date },
    {
      label: "Position",
      value: membership.is_manager ? "Department Manager" : "Team Member",
    },
    { label: "Account Status", value: u.is_active ? "Active" : "Inactive" },
    { label: "Membership", value: membership.is_open ? "Open" : "Closed" },
  ];

  return (
    <div className="max-w-2xl p-6 md:p-8">
      <Link
        href={`/employee/department/${id}/members`}
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M19 12H5M12 5l-7 7 7 7" />
        </svg>
        Back to Members
      </Link>

      <div className="mb-5 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="relative h-24 bg-gradient-to-r from-primary to-emerald-500">
          <div className="absolute -bottom-8 left-6">
            <div
              className={`flex h-16 w-16 items-center justify-center rounded-full ${bg} text-2xl font-extrabold text-white shadow-md ring-4 ring-card`}
            >
              {initials(u.first_name, u.last_name)}
            </div>
          </div>
        </div>

        <div className="px-6 pb-6 pt-12">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-extrabold text-foreground">
                {u.first_name} {u.last_name}
              </h1>
              <p className="mt-0.5 text-sm text-muted-foreground">{u.email}</p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              {membership.is_manager ? (
                <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
                  Manager
                </span>
              ) : null}
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                  u.is_active
                    ? "border border-primary/20 bg-secondary text-primary"
                    : "border border-red-200 bg-red-100 text-red-600"
                }`}
              >
                {u.is_active ? "Active" : "Inactive"}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="mb-5 rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-2">
          <div className="h-5 w-1 rounded-full bg-primary" />
          <h2 className="text-base font-bold text-foreground">Employee Details</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {details.map(({ label, value }) => (
            <div
              key={label}
              className="flex flex-col gap-1 rounded-xl border border-border/50 bg-accent p-3"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {label}
              </p>
              <p className="text-sm font-semibold capitalize text-foreground">{value}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ErrorState } from "@/components/shared/ErrorState";
import { getErrorMessage, isForbidden } from "@/lib/errorHelpers";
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

export default function EmployeeDepartmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [dept, setDept] = useState<Department | null>(null);
  const [members, setMembers] = useState<DepartmentMembership[]>([]);
  const [membersRestricted, setMembersRestricted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    async function load() {
      try {
        setLoading(true);
        setError(null);
        const d = await departmentService.getDepartment(id);
        if (!active) return;
        setDept(d);

        try {
          const m = await departmentService.getDepartmentMembers(id, {
            active_only: true,
            page_size: 100,
          });
          if (active) setMembers(m.results);
        } catch (mErr) {
          if (active && isForbidden(mErr)) {
            setMembersRestricted(true);
          }
        }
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
  }, [id]);

  if (loading) {
    return <div className="p-6 text-sm text-muted-foreground">Loading department...</div>;
  }

  if (error || !dept) {
    return (
      <div className="max-w-3xl p-4 sm:p-6 md:p-8">
        <ErrorState message={error || "Department not found"} />
      </div>
    );
  }

  const manager = members.find((m) => m.is_manager);
  const previewMembers = members.slice(0, 5);

  return (
    <div className="max-w-3xl p-4 sm:p-6 md:p-8">
      <Link
        href="/employee/department"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M19 12H5M12 5l-7 7 7 7" />
        </svg>
        Back
      </Link>

      <div className="mb-5 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="bg-linear-to-r from-primary to-emerald-500 px-4 py-5 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm sm:h-14 sm:w-14">
                <span className="text-xl font-bold text-white sm:text-2xl">
                  {dept.code.slice(0, 3)}
                </span>
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-extrabold text-white sm:text-xl">{dept.name}</h1>
                <p className="mt-0.5 line-clamp-2 text-xs text-white/75 sm:text-sm">
                  {dept.description}
                </p>
              </div>
            </div>

            {manager ? (
              <div className="shrink-0 self-start rounded-xl border border-white/20 bg-white/15 px-3 py-2 backdrop-blur-sm sm:self-auto sm:px-4 sm:py-2.5">
                <p className="mb-1.5 text-xs font-semibold text-white/80">Department Head</p>
                <div className="flex items-center gap-2">
                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-full ${avatarBg(
                      manager.user.first_name || manager.user.email,
                    )} text-xs font-bold text-white ring-2 ring-white/40 sm:h-8 sm:w-8`}
                  >
                    {initials(manager.user.first_name, manager.user.last_name)}
                  </div>
                  <div>
                    <p className="text-xs font-semibold leading-tight text-white">
                      {manager.user.first_name} {manager.user.last_name}
                    </p>
                    <p className="text-[11px] capitalize text-white/70">{manager.user.role}</p>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border bg-muted/20 px-4 py-3 sm:gap-3 sm:px-6 sm:py-4">
          <div className="flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary sm:px-3">
            {dept.active_member_count} Employees
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold sm:px-3 ${
              dept.is_active
                ? "border border-primary/20 bg-secondary text-primary"
                : "border border-red-200 bg-red-100 text-red-600"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                dept.is_active ? "bg-primary" : "bg-red-400"
              }`}
            />
            {dept.is_active ? "Active" : "Inactive"}
          </span>
        </div>
      </div>

      <div className="mb-5 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
        <div className="mb-3 flex items-center gap-2">
          <div className="h-5 w-1 rounded-full bg-primary" />
          <h2 className="text-base font-bold text-foreground">About This Department</h2>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {dept.description || `No description provided for ${dept.name}.`}
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-5 w-1 rounded-full bg-primary" />
            <h2 className="text-base font-bold text-foreground">Our Team</h2>
          </div>
          {!membersRestricted ? (
            <Link
              href={`/employee/department/${id}/members`}
              className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/10 hover:text-primary/80"
            >
              View All
              <svg
                className="h-3.5 w-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.5}
              >
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </Link>
          ) : null}
        </div>

        {membersRestricted ? (
          <p className="text-sm text-muted-foreground">
            Member roster is only visible to members and managers of this department.
          </p>
        ) : members.length === 0 ? (
          <p className="text-sm text-muted-foreground">No visible members.</p>
        ) : (
          <div className="flex flex-wrap gap-4 sm:gap-5">
            {previewMembers.map((m) => (
              <Link
                key={m.id}
                href={`/employee/department/${id}/members/${m.id}`}
                className="group flex w-14 cursor-pointer flex-col items-center gap-1.5 sm:w-16"
              >
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-full sm:h-12 sm:w-12 ${avatarBg(
                    m.user.first_name || m.user.email,
                  )} text-sm font-bold text-white ring-2 ring-transparent transition-all group-hover:ring-primary/50`}
                >
                  {initials(m.user.first_name, m.user.last_name)}
                </div>
                <span className="w-full truncate text-center text-xs text-muted-foreground group-hover:text-foreground">
                  {m.user.first_name || m.user.employee_id}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

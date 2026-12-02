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

export default function DepartmentMembersPage() {
  const { id } = useParams<{ id: string }>();
  const [dept, setDept] = useState<Department | null>(null);
  const [members, setMembers] = useState<DepartmentMembership[]>([]);
  const [restricted, setRestricted] = useState(false);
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
            setRestricted(true);
          } else if (active) {
            setError(getErrorMessage(mErr));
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
    return <div className="p-6 text-sm text-muted-foreground">Loading members...</div>;
  }

  if (error || !dept) {
    return (
      <div className="max-w-4xl p-6 md:p-8">
        <ErrorState message={error || "Department not found"} />
      </div>
    );
  }

  return (
    <div className="max-w-4xl p-6 md:p-8">
      <Link
        href={`/employee/department/${id}`}
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M19 12H5M12 5l-7 7 7 7" />
        </svg>
        Back to {dept.name}
      </Link>

      <div className="relative mb-7 overflow-hidden rounded-2xl bg-gradient-to-r from-primary to-emerald-500 p-6 shadow-md">
        <div className="relative">
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-white/70">
            {dept.name}
          </p>
          <h1 className="text-2xl font-extrabold text-white">Department Members</h1>
          <p className="mt-1 text-sm text-white/80">
            {restricted
              ? "Access restricted to members and managers of this department"
              : `${members.length} visible active member${members.length !== 1 ? "s" : ""}`}
          </p>
        </div>
      </div>

      {restricted ? (
        <div className="rounded-2xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          You do not belong to or manage this department.
        </div>
      ) : members.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card py-20 text-muted-foreground">
          <p className="text-sm">No members in this department yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {members.map((m) => (
            <Link
              key={m.id}
              href={`/employee/department/${id}/members/${m.id}`}
              className="group flex items-center gap-4 rounded-2xl border border-border bg-card p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <div
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full ${avatarBg(
                  m.user.first_name || m.user.email,
                )} text-lg font-bold text-white ring-2 ring-transparent transition-all group-hover:ring-primary/40`}
              >
                {initials(m.user.first_name, m.user.last_name)}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-foreground transition-colors group-hover:text-primary">
                  {m.user.first_name} {m.user.last_name}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">{m.user.employee_id}</p>
                <div className="mt-2 flex items-center gap-2">
                  {m.is_manager ? (
                    <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                      Manager
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold capitalize text-secondary-foreground">
                      {m.user.role}
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      m.user.is_active ? "bg-secondary text-primary" : "bg-red-100 text-red-600"
                    }`}
                  >
                    {m.user.is_active ? "Active" : "Inactive"}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

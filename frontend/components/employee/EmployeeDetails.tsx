"use client";

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import type { Employee } from "@/types/employee";
import { Mail, Phone, Briefcase, Calendar, Building2, BadgeCheck } from "lucide-react";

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

// ─── Detail Row ───────────────────────────────────────────────────────────────

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-7 h-7 rounded-md bg-muted flex items-center justify-center shrink-0 mt-0.5">
        <Icon size={13} className="text-muted-foreground" />
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium text-foreground">{value || "—"}</p>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

type Props = {
  employee: Employee | null;
  open: boolean;
  onClose: () => void;
};

export default function EmployeeDetail({ employee, open, onClose }: Props) {
  if (!employee) return null;

  const firstName = employee.profile?.first_name ?? "";
  const lastName = employee.profile?.last_name ?? "";
  const fullName = `${firstName} ${lastName}`.trim();
  const initials = getInitials(firstName, lastName);
  const department = employee.departments.find((d) => d.end_date === null);

  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">

        {/* Header */}
        <SheetHeader className="pb-4 border-b border-border">
          <div className="flex items-center gap-4">
            {/* Avatar */}
            <div className="w-14 h-14 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-lg font-bold shrink-0">
              {initials}
            </div>
            <div>
              <SheetTitle className="text-base font-semibold text-foreground">
                {fullName}
              </SheetTitle>
              <SheetDescription className="text-xs text-muted-foreground">
                {employee.profile?.designation || "No designation"}
              </SheetDescription>
              <p className="text-xs text-muted-foreground mt-0.5">
                {employee.email}
              </p>
            </div>
          </div>

          {/* Status badge */}
          <div className="mt-3">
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
        </SheetHeader>

        {/* Body */}
        <div className="py-5 space-y-6">

          {/* Personal Information */}
          <section>
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Personal Information
            </h3>
            <div className="space-y-3">
              <DetailRow
                icon={Mail}
                label="Email"
                value={employee.email}
              />
              <DetailRow
                icon={Phone}
                label="Phone"
                value={employee.profile?.phone || "—"}
              />
            </div>
          </section>

          {/* Employment Details */}
          <section>
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Employment Details
            </h3>
            <div className="space-y-3">
              <DetailRow
                icon={BadgeCheck}
                label="Employee ID"
                value={employee.employee_id}
              />
              <DetailRow
                icon={Briefcase}
                label="Position"
                value={employee.profile?.designation || "—"}
              />
              <DetailRow
                icon={Building2}
                label="Department"
                value={department?.department_name || "—"}
              />
              <DetailRow
                icon={Calendar}
                label="Join Date"
                value={formatDate(employee.profile?.join_date)}
              />
              {employee.profile?.end_date && (
                <DetailRow
                  icon={Calendar}
                  label="End Date"
                  value={formatDate(employee.profile.end_date)}
                />
              )}
            </div>
          </section>

          {/* Role */}
          <section>
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Role & Access
            </h3>
            <div className="space-y-3">
              <DetailRow
                icon={BadgeCheck}
                label="System Role"
                value={employee.role.charAt(0).toUpperCase() + employee.role.slice(1)}
              />
            </div>
          </section>

          {/* Notes */}
          {employee.profile?.notes && (
            <section>
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                Notes
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed bg-muted rounded-lg p-3">
                {employee.profile.notes}
              </p>
            </section>
          )}

        </div>
      </SheetContent>
    </Sheet>
  );
}

"use client";

import { useState } from "react";
import {
  BadgeCheck,
  Briefcase,
  Building2,
  Calendar,
  KeyRound,
  Mail,
  Phone,
} from "lucide-react";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { isMockMode } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errorHelpers";
import { userService } from "@/services/userService";
import type { Employee } from "@/types/employee";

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
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-muted">
        <Icon size={13} className="text-muted-foreground" />
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium text-foreground">{value || "—"}</p>
      </div>
    </div>
  );
}

type Props = {
  employee: Employee | null;
  open: boolean;
  onClose: () => void;
  onTempPassword?: (tempPassword: string) => void;
};

export default function EmployeeDetail({ employee, open, onClose, onTempPassword }: Props) {
  const [resetting, setResetting] = useState(false);

  if (!employee) return null;

  const firstName = employee.profile?.first_name ?? "";
  const lastName = employee.profile?.last_name ?? "";
  const fullName = `${firstName} ${lastName}`.trim() || employee.email;
  const initials = getInitials(firstName, lastName) || employee.email[0]?.toUpperCase() || "U";
  const department = employee.departments.find((d) => d.end_date === null);

  async function handleResetPassword() {
    if (!employee || isMockMode()) return;
    if (!confirm(`Reset password for ${fullName}? They will be forced to change it on next login.`)) {
      return;
    }
    setResetting(true);
    try {
      const res = await userService.resetPassword(employee.id);
      toast.success("Password reset successfully");
      onTempPassword?.(res.temporary_password);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setResetting(false);
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
              {initials}
            </div>
            <div>
              <SheetTitle className="text-base font-semibold text-foreground">{fullName}</SheetTitle>
              <SheetDescription className="text-xs text-muted-foreground">
                {employee.profile?.designation || "No designation"}
              </SheetDescription>
              <p className="mt-0.5 text-xs text-muted-foreground">{employee.email}</p>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                employee.is_active ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-600"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  employee.is_active ? "bg-emerald-500" : "bg-red-500"
                }`}
              />
              {employee.is_active ? "Active" : "Inactive"}
            </span>

            {!isMockMode() ? (
              <button
                type="button"
                onClick={handleResetPassword}
                disabled={resetting}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
              >
                <KeyRound size={12} />
                {resetting ? "Resetting..." : "Reset Password"}
              </button>
            ) : null}
          </div>
        </SheetHeader>

        <div className="space-y-6 py-5">
          <section>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Personal Information
            </h3>
            <div className="space-y-3">
              <DetailRow icon={Mail} label="Email" value={employee.email} />
              <DetailRow icon={Phone} label="Phone" value={employee.profile?.phone || "—"} />
            </div>
          </section>

          <section>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Employment Details
            </h3>
            <div className="space-y-3">
              <DetailRow icon={BadgeCheck} label="Employee ID" value={employee.employee_id} />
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
              {employee.profile?.end_date ? (
                <DetailRow
                  icon={Calendar}
                  label="End Date"
                  value={formatDate(employee.profile.end_date)}
                />
              ) : null}
            </div>
          </section>

          <section>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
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

          {employee.profile?.notes ? (
            <section>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Notes
              </h3>
              <p className="rounded-lg bg-muted p-3 text-sm leading-relaxed text-muted-foreground">
                {employee.profile.notes}
              </p>
            </section>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}

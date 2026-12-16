"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getSessionUser, isMockMode } from "@/lib/auth";
import { getErrorMessage, mapFieldErrors } from "@/lib/errorHelpers";
import { updateEmployee } from "@/mocks/employeeMockApi";
import { userService } from "@/services/userService";
import type { Employee, UserRole } from "@/types/employee";

type FormData = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  designation: string;
  role: UserRole;
  join_date: string;
  notes: string;
  reason: string;
};

function Field({
  label,
  required,
  error,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-foreground">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </label>
      {children}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}

const inputClass =
  "w-full px-3 py-2 text-sm border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring";

type Props = {
  employee: Employee | null;
  open: boolean;
  onClose: () => void;
  onSuccess: (updated: Employee) => void;
};

export default function EditEmployeeModal({ employee, open, onClose, onSuccess }: Props) {
  const currentUser = getSessionUser();
  const isSelf = Boolean(employee && currentUser && employee.id === currentUser.id);

  const [form, setForm] = useState<FormData>({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    designation: "",
    role: "employee",
    join_date: "",
    notes: "",
    reason: "",
  });
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});

  useEffect(() => {
    if (employee && open) {
      setForm({
        first_name: employee.profile?.first_name ?? "",
        last_name: employee.profile?.last_name ?? "",
        email: employee.email,
        phone: employee.profile?.phone ?? "",
        designation: employee.profile?.designation ?? "",
        role: employee.role,
        join_date: employee.profile?.join_date ?? "",
        notes: employee.profile?.notes ?? "",
        reason: "",
      });
      setErrors({});
      setSubmitError("");
    }
  }, [employee, open]);

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
    setSubmitError("");
  }

  function validate(): boolean {
    const newErrors: Partial<Record<keyof FormData, string>> = {};
    if (!form.first_name.trim()) newErrors.first_name = "First name is required";
    if (!form.last_name.trim()) newErrors.last_name = "Last name is required";
    if (!form.designation.trim()) newErrors.designation = "Position is required";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!employee || !validate()) return;

    setLoading(true);
    setSubmitError("");
    try {
      const payload = {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        designation: form.designation.trim(),
        role: isSelf ? undefined : form.role,
        join_date: form.join_date || undefined,
        notes: form.notes.trim(),
        reason: form.role !== employee.role ? form.reason.trim() : undefined,
      };

      const updated = isMockMode()
        ? await updateEmployee(employee.id, payload)
        : await userService.updateUser(employee.id, payload);

      if (updated) {
        onSuccess(updated as Employee);
        onClose();
      }
    } catch (err) {
      const mapped = mapFieldErrors(err);
      if (mapped) {
        setErrors((prev) => ({ ...prev, ...mapped }));
      }
      setSubmitError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  if (!employee) return null;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Employee</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          {submitError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {submitError}
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <Field label="First Name" required error={errors.first_name}>
              <input
                name="first_name"
                value={form.first_name}
                onChange={handleChange}
                className={inputClass}
              />
            </Field>
            <Field label="Last Name" required error={errors.last_name}>
              <input
                name="last_name"
                value={form.last_name}
                onChange={handleChange}
                className={inputClass}
              />
            </Field>
          </div>

          <Field label="Email" error={errors.email}>
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              className={inputClass}
            />
          </Field>

          <Field label="Phone" error={errors.phone}>
            <input
              name="phone"
              value={form.phone}
              onChange={handleChange}
              placeholder="e.g. +977-9800000000"
              className={inputClass}
            />
          </Field>

          <Field label="Position" required error={errors.designation}>
            <input
              name="designation"
              value={form.designation}
              onChange={handleChange}
              className={inputClass}
            />
          </Field>

          <Field label={isSelf ? "Role (cannot change own role)" : "Role"}>
            <select
              name="role"
              value={form.role}
              onChange={handleChange}
              disabled={isSelf}
              className={inputClass}
            >
              <option value="employee">Employee</option>
              <option value="intern">Intern</option>
              <option value="student">Student</option>
              <option value="admin">Admin</option>
            </select>
          </Field>

          {form.role !== employee.role ? (
            <Field label="Reason for Role Change">
              <input
                name="reason"
                value={form.reason}
                onChange={handleChange}
                placeholder="Audit reason (optional)"
                className={inputClass}
              />
            </Field>
          ) : null}

          <Field label="Join Date" error={errors.join_date}>
            <input
              name="join_date"
              type="date"
              value={form.join_date}
              onChange={handleChange}
              className={inputClass}
            />
          </Field>

          <Field label="Notes">
            <textarea
              name="notes"
              value={form.notes}
              onChange={handleChange}
              rows={2}
              className={inputClass}
            />
          </Field>

          <DialogFooter>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {loading ? "Saving..." : "Save Changes"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

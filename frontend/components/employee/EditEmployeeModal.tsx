"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { updateEmployee, getDepartments } from "@/mocks/employeeMockApi";
import type { Employee, Department } from "@/types/employee";

// ─── Types ────────────────────────────────────────────────────────────────────

type FormData = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  designation: string;
  role: "employee" | "admin" | "intern"
  join_date: string;
  notes: string;
};

// ─── Field wrapper ────────────────────────────────────────────────────────────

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
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}

const inputClass =
  "w-full px-3 py-2 text-sm border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring";

// ─── Main Component ───────────────────────────────────────────────────────────

type Props = {
  employee: Employee | null;
  open: boolean;
  onClose: () => void;
  onSuccess: (updated: Employee) => void;
};

export default function EditEmployeeModal({
  employee,
  open,
  onClose,
  onSuccess,
}: Props) {
  const [form, setForm] = useState<FormData>({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    designation: "",
    role: "employee",
    join_date: "",
    notes: "",
  });
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});

  useEffect(() => {
    getDepartments().then(setDepartments);
  }, []);

  // Pre-fill form when employee changes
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
      });
      setErrors({});
    }
  }, [employee, open]);

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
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
    try {
      const updated = await updateEmployee(employee.id, {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        designation: form.designation.trim(),
        role: form.role,
        join_date: form.join_date,
        notes: form.notes.trim(),
      });

      if (updated) {
        onSuccess(updated);
        onClose();
      }
    } finally {
      setLoading(false);
    }
  }

  if (!employee) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Employee</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">

          {/* Name row */}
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

          {/* Email */}
          <Field label="Email">
            <input
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              className={inputClass}
            />
          </Field>

          {/* Phone */}
          <Field label="Phone">
            <input
              name="phone"
              value={form.phone}
              onChange={handleChange}
              placeholder="e.g. 9800000000"
              className={inputClass}
            />
          </Field>

          {/* Position */}
          <Field label="Position" required error={errors.designation}>
            <input
              name="designation"
              value={form.designation}
              onChange={handleChange}
              className={inputClass}
            />
          </Field>

          {/* Role */}
          <Field label="Role">
            <select
              name="role"
              value={form.role}
              onChange={handleChange}
              className={inputClass}
            >
              <option value="employee">Employee</option>
              <option value="admin">Admin</option>
              <option value="intern">Intern</option>
              <option value="student">Student</option>
            </select>
          </Field>

          {/* Join Date */}
          <Field label="Join Date">
            <input
              name="join_date"
              type="date"
              value={form.join_date}
              onChange={handleChange}
              className={inputClass}
            />
          </Field>

          {/* Notes */}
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
              className="px-4 py-2 text-sm font-medium text-muted-foreground border border-border rounded-lg hover:bg-muted transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {loading ? "Saving..." : "Save Changes"}
            </button>
          </DialogFooter>

        </form>
      </DialogContent>
    </Dialog>
  );
}

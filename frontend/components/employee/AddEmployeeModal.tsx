"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { isMockMode } from "@/lib/auth";
import { getErrorMessage, mapFieldErrors } from "@/lib/errorHelpers";
import { createEmployee, getDepartments as getMockDepartments } from "@/mocks/employeeMockApi";
import { departmentService } from "@/services/departmentService";
import { userService } from "@/services/userService";
import type { Department, UserRole } from "@/types/employee";

type FormData = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  designation: string;
  department_id: string;
  role: UserRole;
  join_date: string;
  notes: string;
};

const EMPTY_FORM: FormData = {
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  designation: "",
  department_id: "",
  role: "employee",
  join_date: "",
  notes: "",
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
  open: boolean;
  onClose: () => void;
  onSuccess: (tempPassword: string) => void;
};

export default function AddEmployeeModal({ open, onClose, onSuccess }: Props) {
  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});

  useEffect(() => {
    if (!open) return;
    const todayIso = new Date().toISOString().split("T")[0];
    setForm({ ...EMPTY_FORM, join_date: todayIso });
    setErrors({});
    setSubmitError("");

    if (isMockMode()) {
      getMockDepartments().then(setDepartments);
    } else {
      departmentService
        .getDepartments({ is_active: true, page_size: 100 })
        .then((res) => setDepartments(res.results))
        .catch(() => setDepartments([]));
    }
  }, [open]);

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
    if (!validate()) return;
    setLoading(true);
    setSubmitError("");
    try {
      if (isMockMode()) {
        const result = await createEmployee({
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          email: form.email.trim() || undefined,
          phone: form.phone.trim(),
          designation: form.designation.trim(),
          role: form.role,
          join_date: form.join_date || undefined,
          notes: form.notes.trim(),
        });
        onSuccess(result.temporary_password);
        onClose();
        return;
      }

      const result = await userService.createUser({
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim() || undefined,
        phone: form.phone.trim(),
        designation: form.designation.trim(),
        role: form.role,
        join_date: form.join_date || undefined,
        notes: form.notes.trim(),
      });

      if (form.department_id) {
        try {
          await departmentService.addDepartmentMember(form.department_id, {
            user_id: result.user.id,
            is_manager: false,
            start_date: form.join_date || undefined,
          });
        } catch (deptErr) {
          toast.warning(
            `User created, but assigning department failed: ${getErrorMessage(deptErr)}`,
          );
        }
      }

      onSuccess(result.temporary_password);
      onClose();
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

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add New Employee</DialogTitle>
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
                placeholder="e.g. Rajesh"
                className={inputClass}
              />
            </Field>
            <Field label="Last Name" required error={errors.last_name}>
              <input
                name="last_name"
                value={form.last_name}
                onChange={handleChange}
                placeholder="e.g. Kumar"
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
              placeholder="Auto-generated if left empty"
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
              placeholder="e.g. Frontend Developer"
              className={inputClass}
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Department">
              <select
                name="department_id"
                value={form.department_id}
                onChange={handleChange}
                className={inputClass}
              >
                <option value="">Select department</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Role">
              <select name="role" value={form.role} onChange={handleChange} className={inputClass}>
                <option value="employee">Employee</option>
                <option value="intern">Intern</option>
                <option value="student">Student</option>
                <option value="admin">Admin</option>
              </select>
            </Field>
          </div>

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
              placeholder="Any additional notes..."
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
              {loading ? "Creating..." : "Create Employee"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

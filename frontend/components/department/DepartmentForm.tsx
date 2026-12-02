"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { isMockMode } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errorHelpers";
import {
  type CreateDepartmentFormValues,
  validateCreateDepartment,
} from "@/schemas/departmentSchema";
import { departmentService } from "@/services/departmentService";
import { userService } from "@/services/userService";
import type { Department } from "@/types/department";
import type { User } from "@/types/user";

interface Props {
  token?: string;
  existing?: Department;
  onSuccess?: (dept: Department) => void;
}

export default function DepartmentForm({ existing, onSuccess }: Props) {
  const router = useRouter();
  const isEdit = !!existing;

  const [form, setForm] = useState<CreateDepartmentFormValues>({
    name: existing?.name ?? "",
    code: existing?.code ?? "",
    description: existing?.description ?? "",
  });
  const [initialManagerId, setInitialManagerId] = useState("");
  const [users, setUsers] = useState<User[]>([]);
  const [errors, setErrors] = useState<Partial<CreateDepartmentFormValues>>({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    if (isEdit || isMockMode()) return;
    userService
      .getUsers({ is_active: true, page_size: 100 })
      .then((res) => setUsers(res.results))
      .catch(() => setUsers([]));
  }, [isEdit]);

  function update(key: keyof CreateDepartmentFormValues, value: string) {
    setForm((prev) => ({ ...prev, [key]: key === "code" ? value.toUpperCase() : value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validateCreateDepartment(form);
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }

    setLoading(true);
    setApiError(null);
    try {
      const payload = {
        name: form.name.trim(),
        code: form.code.trim(),
        description: form.description.trim(),
      };
      const dept =
        isEdit && existing
          ? await departmentService.updateDepartment(existing.id, payload)
          : await departmentService.createDepartment(payload);

      if (!isEdit && initialManagerId) {
        try {
          await departmentService.addDepartmentMember(dept.id, {
            user_id: initialManagerId,
            is_manager: true,
          });
        } catch (memberErr) {
          toast.warning(
            `Department created, but assigning manager failed: ${getErrorMessage(memberErr)}`,
          );
        }
      }

      toast.success(isEdit ? "Department updated" : "Department created");
      onSuccess?.(dept);
      router.push("/admin/department");
    } catch (err: unknown) {
      setApiError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {apiError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {apiError}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-foreground">
            Department Name <span className="text-red-500">*</span>
          </label>
          <input
            required
            value={form.name}
            onChange={(e) => update("name", e.target.value)}
            placeholder="e.g. Product Management"
            className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-foreground placeholder-muted-foreground transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name}</p>}
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-foreground">
            Department Code <span className="text-red-500">*</span>
          </label>
          <input
            required
            value={form.code}
            onChange={(e) => update("code", e.target.value)}
            placeholder="e.g. PM"
            maxLength={32}
            className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-foreground placeholder-muted-foreground transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          {errors.code && <p className="mt-1 text-xs text-red-500">{errors.code}</p>}
        </div>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-semibold text-foreground">Description</label>
        <textarea
          rows={3}
          value={form.description}
          onChange={(e) => update("description", e.target.value)}
          placeholder="Brief description of this department's responsibilities…"
          className="w-full resize-none rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-foreground placeholder-muted-foreground transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      </div>

      {!isEdit ? (
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-foreground">
            Initial Department Manager (optional)
          </label>
          <select
            value={initialManagerId}
            onChange={(e) => setInitialManagerId(e.target.value)}
            className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-foreground transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="">Assign later from department page</option>
            {users.map((u) => {
              const name = [u.profile?.first_name, u.profile?.last_name]
                .filter(Boolean)
                .join(" ")
                .trim();
              return (
                <option key={u.id} value={u.id}>
                  {name || u.email} ({u.employee_id})
                </option>
              );
            })}
          </select>
        </div>
      ) : null}

      <div className="flex items-center gap-3 pt-2">
        <button
          type="button"
          onClick={() => router.back()}
          className="rounded-xl border border-border px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted/50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 disabled:opacity-60"
        >
          {loading ? "Saving..." : isEdit ? "Save Changes" : "Create Department"}
        </button>
      </div>
    </form>
  );
}

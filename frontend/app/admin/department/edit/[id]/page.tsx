"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import DepartmentForm from "@/components/department/DepartmentForm";
import { ErrorState } from "@/components/shared/ErrorState";
import { getErrorMessage } from "@/lib/errorHelpers";
import { departmentService } from "@/services/departmentService";
import type { Department } from "@/types/department";

export default function EditDepartmentPage() {
  const { id } = useParams<{ id: string }>();
  const [dept, setDept] = useState<Department | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    departmentService
      .getDepartment(id)
      .then(setDept)
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <div className="p-6 text-sm text-muted-foreground">Loading department...</div>;
  }

  if (error || !dept) {
    return (
      <div className="max-w-2xl p-6 md:p-8">
        <ErrorState message={error || "Department not found"} />
      </div>
    );
  }

  return (
    <div className="max-w-2xl p-6 md:p-8">
      <Link
        href="/admin/department"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-primary"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M19 12H5M12 5l-7 7 7 7" />
        </svg>
        Back to Departments
      </Link>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-6">
          <h1 className="text-xl font-bold text-foreground">Edit Department</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Update information for <span className="font-semibold text-foreground">{dept.name}</span>
          </p>
        </div>
        <DepartmentForm existing={dept} />
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import DepartmentStatsCards from "@/components/department/DepartmentStatsCards";
import DepartmentTable from "@/components/department/DepartmentTable";
import { ErrorState } from "@/components/shared/ErrorState";
import { getErrorMessage } from "@/lib/errorHelpers";
import { departmentService } from "@/services/departmentService";
import type { Department } from "@/types/department";

export default function AdminDepartmentClient() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const all: Department[] = [];
      let page = 1;
      while (true) {
        const res = await departmentService.getDepartments({ page, page_size: 100 });
        all.push(...res.results);
        if (!res.next) break;
        page += 1;
      }
      setDepartments(all);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleArchive(id: string) {
    if (!confirm("Archive this department? Members will no longer have active memberships here.")) {
      return;
    }
    try {
      const updated = await departmentService.archiveDepartment(id);
      setDepartments((prev) => prev.map((d) => (d.id === id ? updated : d)));
      toast.success("Department archived");
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  if (loading) {
    return <div className="py-12 text-center text-sm text-muted-foreground">Loading departments...</div>;
  }

  if (error) {
    return <ErrorState message={error} onRetry={load} />;
  }

  return (
    <>
      <DepartmentStatsCards departments={departments} />
      <div className="mt-6">
        <DepartmentTable departments={departments} onArchive={handleArchive} />
      </div>
    </>
  );
}

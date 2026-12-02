import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { DepartmentAnalytics } from "@/types/analytics";
import { Users, Briefcase, FileText } from "lucide-react";
import Link from "next/link";

interface Props {
  data: DepartmentAnalytics[];
  loading?: boolean;
}

export function DepartmentAnalyticsTable({ data, loading }: Props) {
  if (loading) {
    return (
      <Card className="p-6">
        <h3 className="mb-4 font-semibold">Department Overview</h3>
        <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
          Loading...
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <h3 className="mb-4 font-semibold">Department Overview</h3>

      {data.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">No departments found</p>
      ) : (
        <div className="space-y-3">
          {data.map((dept) => (
            <div key={dept.departmentId} className="rounded-lg border p-3">
              <div className="flex items-center justify-between">
                <Link
                  href={`/admin/department/${dept.departmentId}`}
                  className="font-medium hover:underline"
                >
                  {dept.departmentName}
                </Link>
                <div className="flex gap-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Users className="h-4 w-4" />
                    <span>{dept.memberCount}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Briefcase className="h-4 w-4" />
                    <span>{dept.activeProjects}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <FileText className="h-4 w-4" />
                    <span>{dept.pendingLeaveRequests}</span>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

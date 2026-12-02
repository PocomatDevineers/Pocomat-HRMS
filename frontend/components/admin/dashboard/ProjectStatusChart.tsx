"use client";

import { Card } from "@/components/ui/card";
import type { ProjectStatusBreakdown } from "@/types/analytics";
import { ProjectStatusBadge } from "@/components/projects/ProjectStatusBadge";

interface Props {
  data: ProjectStatusBreakdown[];
  loading?: boolean;
}

export function ProjectStatusChart({ data, loading }: Props) {
  if (loading) {
    return (
      <Card className="p-6">
        <h3 className="mb-4 font-semibold">Project Status Distribution</h3>
        <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
          Loading...
        </div>
      </Card>
    );
  }

  const total = data.reduce((sum, item) => sum + item.count, 0);

  return (
    <Card className="p-6">
      <h3 className="mb-4 font-semibold">Project Status Distribution</h3>

      <div className="space-y-3">
        {data.map((item) => (
          <div key={item.status} className="space-y-1">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <ProjectStatusBadge status={item.status} />
                <span className="text-muted-foreground">{item.count} projects</span>
              </div>
              <span className="font-medium">{item.percentage.toFixed(1)}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${item.percentage}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {total === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">No projects found</p>
      )}
    </Card>
  );
}

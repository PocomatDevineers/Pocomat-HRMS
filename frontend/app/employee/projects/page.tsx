"use client";

import { useMemo, useState } from "react";
import { FolderKanban, Loader2 } from "lucide-react";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/pageHeader";
import { useMyProjects } from "@/hooks/useMyProjects";
import type { ProjectStatus } from "@/types/project";

const STATUSES: Array<{ value: ProjectStatus | ""; label: string }> = [
  { value: "", label: "All Statuses" },
  { value: "planning", label: "Planning" },
  { value: "active", label: "Active" },
  { value: "on_hold", label: "On Hold" },
  { value: "completed", label: "Completed" },
];

function ProjectsContent({ statusFilter }: { statusFilter: ProjectStatus | "" }) {
  // Same object between renders, so the hook only refetches when the filter changes
  const params = useMemo(() => ({ status: statusFilter || undefined }), [statusFilter]);
  const { data, loading, error } = useMyProjects(params);

  if (error) {
    return <ErrorState error={error} message="Failed to load projects" />;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!data || data.results.length === 0) {
    return (
      <EmptyState
        icon={FolderKanban}
        message="No projects found"
        description={
          statusFilter
            ? "You don't have any projects with this status."
            : "You haven't been assigned to any projects yet."
        }
      />
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {data.results.map((project) => (
        <ProjectCard key={project.id} project={project} href={`/employee/projects/${project.id}`} />
      ))}
    </div>
  );
}

export default function EmployeeProjectsPage() {
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | "">("");

  return (
    <div className="p-4 sm:p-6 md:p-8">
      <PageHeader
        title="My Projects"
        description="Projects you're currently assigned to"
        actions={
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ProjectStatus | "")}
            className="rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        }
      />

      <ProjectsContent statusFilter={statusFilter} />
    </div>
  );
}
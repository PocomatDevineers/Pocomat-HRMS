"use client";

import { Suspense, useState } from "react";
import { PageHeader } from "@/components/shared/pageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { useProjects } from "@/hooks/useProjects";
import { FolderKanban, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import type { ProjectStatus } from "@/types/project";

function ProjectsContent({ statusFilter }: { statusFilter: ProjectStatus | "" }) {
  const { data, loading, error } = useProjects({ status: statusFilter || undefined });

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
            ? "No projects found with this status."
            : "No projects have been created yet."
        }
      />
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {data.results.map((project) => (
        <ProjectCard key={project.id} project={project} href={`/admin/projects/${project.id}`} />
      ))}
    </div>
  );
}

export default function AdminProjectsPage() {
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | "">("");

  const statuses: Array<{ value: ProjectStatus | ""; label: string }> = [
    { value: "", label: "All Statuses" },
    { value: "planning", label: "Planning" },
    { value: "active", label: "Active" },
    { value: "on_hold", label: "On Hold" },
    { value: "completed", label: "Completed" },
    { value: "archived", label: "Archived" },
  ];

  return (
    <div className="p-4 sm:p-6 md:p-8">
      <PageHeader
        title="All Projects"
        description="Manage all projects across the organization"
        actions={
          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ProjectStatus | "")}
              className="rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {statuses.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <Link href="/admin/projects/create">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                New Project
              </Button>
            </Link>
          </div>
        }
      />

      <Suspense
        fallback={
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        }
      >
        <ProjectsContent statusFilter={statusFilter} />
      </Suspense>
    </div>
  );
}

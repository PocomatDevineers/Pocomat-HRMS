"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, X } from "lucide-react";
import { ProjectForm } from "@/components/projects/ProjectForm";
import { PageHeader } from "@/components/shared/pageHeader";
import { Card } from "@/components/ui/card";
import { getErrorMessage } from "@/lib/errorHelpers";
import { projectService } from "@/services/projectService";
import type { CreateProjectPayload, UpdateProjectPayload } from "@/types/project";

// Access is checked in app/admin/projects/layout.tsx
export default function CreateProjectPage() {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleCreateProject(payload: CreateProjectPayload | UpdateProjectPayload) {
    setActionError(null);
    try {
      const project = await projectService.createProject(payload as CreateProjectPayload);
      setNotice(`Project "${project.name}" created successfully!`);

      // Redirect to project details after a short delay
      setTimeout(() => {
        router.push(`/admin/projects/${project.id}`);
      }, 1500);
    } catch (err) {
      setActionError(getErrorMessage(err));
      throw err;
    }
  }

  return (
    <div className="p-4 sm:p-6 md:p-8">
      <PageHeader
        title="Create New Project"
        description="Set up a new project with team members and goals"
        breadcrumb={
          <Link
            href="/admin/projects"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Projects
          </Link>
        }
      />

      {notice && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-primary/20 bg-secondary/70 px-4 py-3 text-sm font-medium text-primary">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="flex-1">{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {actionError && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <X className="h-4 w-4 shrink-0" />
          <span className="flex-1">{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <Card className="p-6">
        <ProjectForm
          onSubmit={handleCreateProject}
          onCancel={() => router.push("/admin/projects")}
          submitLabel="Create Project"
        />
      </Card>
    </div>
  );
}
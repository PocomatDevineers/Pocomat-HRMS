// Project card component for list views

import Link from "next/link";
import { Calendar, Building2, Users } from "lucide-react";
import { Card } from "@/components/ui/card";
import { ProjectStatusBadge } from "./ProjectStatusBadge";
import { ProjectMemberBadge } from "./ProjectMemberBadge";
import { ProjectProgress } from "./ProjectProgress";
import type { MyProject, Project } from "@/types/project";
import { format } from "date-fns";

interface ProjectCardProps {
  project: Project | MyProject;
  href: string;
}

export function ProjectCard({ project, href }: ProjectCardProps) {
  const isMyProject = "my_role_in_project" in project;
  const myRole = isMyProject ? project.my_role_in_project : null;

  // Calculate simple progress (placeholder - real calculation would use tasks/reports)
  const progress = project.status === "completed" ? 100 : project.status === "active" ? 65 : 20;

  return (
    <Link href={href}>
      <Card className="group relative overflow-hidden transition-all hover:shadow-md hover:border-primary/50">
        <div className="p-5">
          {/* Header */}
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="text-lg font-semibold tracking-tight text-foreground group-hover:text-primary transition-colors line-clamp-1">
                {project.name}
              </h3>
            </div>
            <ProjectStatusBadge status={project.status} />
          </div>

          {/* Description */}
          <p className="mb-4 line-clamp-2 text-sm text-muted-foreground">{project.description}</p>

          {/* Progress */}
          <ProjectProgress percentage={progress} label="Progress" className="mb-4" />

          {/* Meta Information */}
          <div className="space-y-2 text-sm">
            {/* Department */}
            {project.department && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Building2 className="h-4 w-4 shrink-0" />
                <span className="truncate">{project.department.name}</span>
              </div>
            )}

            {/* Dates */}
            <div className="flex items-center gap-2 text-muted-foreground">
              <Calendar className="h-4 w-4 shrink-0" />
              <span>
                {format(new Date(project.start_date), "MMM d, yyyy")}
                {project.end_date && ` - ${format(new Date(project.end_date), "MMM d, yyyy")}`}
              </span>
            </div>

            {/* Team Size */}
            <div className="flex items-center gap-2 text-muted-foreground">
              <Users className="h-4 w-4 shrink-0" />
              <span>
                {project.active_member_count} {project.active_member_count === 1 ? "member" : "members"}
              </span>
            </div>
          </div>

          {/* My Role Badge (for MyProject) */}
          {myRole && (
            <div className="mt-4 pt-4 border-t">
              <ProjectMemberBadge role={myRole} />
            </div>
          )}
        </div>
      </Card>
    </Link>
  );
}

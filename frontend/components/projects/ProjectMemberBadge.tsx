// Project member role badge component

import { Badge } from "@/components/ui/badge";
import { getRoleBadgeVariant } from "@/lib/projectAccess";
import type { ProjectMemberRole } from "@/types/project";
import { Crown, User } from "lucide-react";

interface ProjectMemberBadgeProps {
  role: ProjectMemberRole;
  className?: string;
  showIcon?: boolean;
}

export function ProjectMemberBadge({ role, className, showIcon = true }: ProjectMemberBadgeProps) {
  return (
    <Badge variant={getRoleBadgeVariant(role)} className={className}>
      {showIcon && (role === "lead" ? <Crown className="mr-1 h-3 w-3" /> : <User className="mr-1 h-3 w-3" />)}
      {role === "lead" ? "Lead" : "Member"}
    </Badge>
  );
}

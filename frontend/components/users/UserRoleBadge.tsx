"use client";

import { Badge } from "@/components/ui/badge";
import type { UserRole } from "@/types/user";
import { Shield, User, GraduationCap, BookOpen } from "lucide-react";

interface Props {
  role: UserRole;
}

const roleConfig: Record<
  UserRole,
  { label: string; variant: "default" | "secondary" | "outline"; icon: typeof Shield }
> = {
  admin: {
    label: "Admin",
    variant: "default",
    icon: Shield,
  },
  employee: {
    label: "Employee",
    variant: "secondary",
    icon: User,
  },
  intern: {
    label: "Intern",
    variant: "outline",
    icon: GraduationCap,
  },
  student: {
    label: "Student",
    variant: "outline",
    icon: BookOpen,
  },
};

export function UserRoleBadge({ role }: Props) {
  const config = roleConfig[role];
  const Icon = config.icon;

  return (
    <Badge variant={config.variant} className="gap-1">
      <Icon className="h-3 w-3" />
      {config.label}
    </Badge>
  );
}

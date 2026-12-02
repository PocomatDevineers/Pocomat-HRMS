// Project permission helpers for frontend UI visibility
// Backend permissions are authoritative; these are for display only

import type { SessionUser } from "@/types/auth";
import type { MyProject, Project } from "@/types/project";

/**
 * Can user create projects?
 * Admin: yes (any department or none)
 * Department Manager: yes (for managed departments)
 * Others: no
 */
export function canCreateProject(user: SessionUser): boolean {
  return user.role === "admin" || user.isApprover;
}

/**
 * Can user edit this project?
 * Admin: yes
 * Department Manager (of project's department): yes
 * Project Lead: yes
 * Others: no
 */
export function canEditProject(user: SessionUser, project: Project | MyProject): boolean {
  if (user.role === "admin") return true;

  // Check if user is project lead
  if ("my_role_in_project" in project) {
    if (project.my_role_in_project === "lead") return true;
  }

  // Department managers can edit projects in their departments
  // Note: Full check would require department membership data
  if (user.isApprover && project.department) {
    return true; // Simplified: assume manager if isApprover
  }

  return false;
}

/**
 * Can user archive this project?
 * Admin: yes
 * Department Manager (of project's department): yes
 * Project Lead: NO (leads cannot archive)
 * Others: no
 */
export function canArchiveProject(user: SessionUser, project: Project | MyProject): boolean {
  if (user.role === "admin") return true;

  // Department managers can archive projects in their departments
  if (user.isApprover && project.department) {
    return true; // Simplified: assume manager if isApprover
  }

  return false;
}

/**
 * Can user manage members of this project?
 * Admin: yes
 * Department Manager (of project's department): yes
 * Project Lead: yes
 * Others: no
 */
export function canManageProjectMembers(user: SessionUser, project: Project | MyProject): boolean {
  if (user.role === "admin") return true;

  // Check if user is project lead
  if ("my_role_in_project" in project) {
    if (project.my_role_in_project === "lead") return true;
  }

  // Department managers can manage members
  if (user.isApprover && project.department) {
    return true;
  }

  return false;
}

/**
 * Is user a project lead on this project?
 */
export function isProjectLead(project: MyProject): boolean {
  return project.my_role_in_project === "lead";
}

/**
 * Is user an active member of this project?
 */
export function isProjectMember(project: MyProject): boolean {
  return project.my_role_in_project !== null;
}

/**
 * Can user view project details?
 * Based on backend scoping:
 * Admin: all projects
 * Department Manager: managed departments + their memberships
 * Employee/Intern/Student: only their active memberships
 */
export function canViewProject(user: SessionUser, project: Project | MyProject): boolean {
  if (user.role === "admin") return true;

  // If it's MyProject and user has a role, they can view it
  if ("my_role_in_project" in project && project.my_role_in_project) {
    return true;
  }

  // Department managers can view department projects
  if (user.isApprover && project.department) {
    return true;
  }

  return false;
}

/**
 * Get role badge variant for styling
 */
export function getRoleBadgeVariant(role: "lead" | "member"): "default" | "secondary" {
  return role === "lead" ? "default" : "secondary";
}

/**
 * Get status badge variant for styling
 */
export function getStatusBadgeVariant(
  status: string,
): "default" | "secondary" | "outline" | "destructive" {
  switch (status) {
    case "active":
      return "default"; // Using default as success
    case "planning":
      return "secondary";
    case "on_hold":
      return "outline";
    case "completed":
      return "secondary";
    case "archived":
      return "destructive";
    default:
      return "default";
  }
}

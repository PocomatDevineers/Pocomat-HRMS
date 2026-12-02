import type { SessionUser } from "@/types/auth";

// Team requests, review, calendar, analytics: admins and department managers (server scopes the data)
export const canUseApproverArea = (u: SessionUser) => u.role === "admin" || u.isApprover;

// Holidays and settings: backend allows admins only
export const isHrAdmin = (u: SessionUser) => u.role === "admin";

// Project management: admins and department managers
export const canManageProjects = (u: SessionUser) => u.role === "admin" || u.isApprover;

export const canCreateProjects = (u: SessionUser) => canManageProjects(u);
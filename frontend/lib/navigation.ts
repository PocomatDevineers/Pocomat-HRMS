import {
  BarChart3, Building2, CalendarCheck, CalendarDays, CheckSquare, ClipboardList, Clock,
  FileText, FolderKanban, History, LayoutDashboard, Lightbulb, ShieldCheck, User, Users,
  Settings, Shield, Download, type LucideIcon,
} from "lucide-react";
import { canUseApproverArea, isHrAdmin } from "@/lib/access";
import type { SessionUser } from "@/types/auth";

export interface NavChild { label: string; href: string }

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  disabled?: boolean;
  children?: NavChild[];
}

export function buildNav(user: SessionUser): NavItem[] {
  const isAdmin = user.role === "admin";
  const base = isAdmin ? "/admin" : "/employee";

  const items: NavItem[] = [
    { label: "Dashboard", href: "/", icon: LayoutDashboard },
    { label: "Attendance", href: `${base}/attendance`, icon: Clock },
    {
      label: "My Leave",
      href: "/employee/leave",
      icon: CalendarCheck,
      children: [
        { label: "Overview",        href: "/employee/leave" },
        { label: "Apply for leave", href: "/employee/leave/apply" },
        { label: "My requests",     href: "/employee/leave/history" },
        { label: "Calendar",        href: "/employee/leave/calendar" },
      ],
    },
  ];

  if (canUseApproverArea(user)) {
    const children: NavChild[] = [
      { label: "Overview",  href: "/admin/leave" },
      { label: isAdmin ? "All requests" : "Team requests", href: "/admin/leave/requests" },
      { label: "Calendar",  href: "/admin/leave/calendar" },
      { label: "Analytics", href: "/admin/leave/analytics" },
    ];
    if (isHrAdmin(user)) children.push({ label: "Holidays", href: "/admin/leave/holidays" });
    items.push({ label: "Team Leave", href: "/admin/leave", icon: CalendarDays, children });
  }

  items.push(
    { label: "Daily Reports", href: `${base}/daily-reports`, icon: ClipboardList },
    {
      label: "Departments",
      href: isAdmin ? "/admin/department" : "/employee/department",
      icon: Building2,
      children: isAdmin
        ? [
            { label: "All Departments", href: "/admin/department" },
            { label: "Add Department",  href: "/admin/department/create" },
          ]
        : undefined,
    },
    { label: "My Projects", href: `${base}/projects`, icon: FolderKanban },
  );

  // Employee-only features
  if (!isAdmin) {
    items.push(
      { label: "My Tasks", href: "/employee/tasks", icon: CheckSquare },
      {
        label: "My Reports",
        href: "/employee/reports",
        icon: FileText,
        children: [
          { label: "All Reports", href: "/employee/reports" },
          { label: "Work History", href: "/employee/work-history" },
        ],
      },
      { label: "Proposals", href: "/employee/proposals", icon: Lightbulb },
    );
  }

  // Admin/Manager features
  if (canUseApproverArea(user)) {
    items.push(
      { label: "Team Reports", href: "/admin/team-reports", icon: ShieldCheck },
      { label: "Proposals", href: "/admin/proposals", icon: Lightbulb },
    );
  }

  // Admin-only features (Phase 4)
  if (isHrAdmin(user)) {
    items.push(
      { label: "Admin Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
      { label: "Users", href: "/admin/users", icon: Users },
      { label: "Audit Log", href: "/admin/audit", icon: Shield },
      { label: "Data Export", href: "/admin/exports", icon: Download },
      { label: "Settings", href: "/admin/settings", icon: Settings },
      { label: "Reports", href: "/admin/reports", icon: BarChart3 },
    );
  }

  items.push({
    label: "My Profile",
    href: isAdmin ? "/admin/profile" : "/employee/profile",
    icon: User,
  });

  return items;
}

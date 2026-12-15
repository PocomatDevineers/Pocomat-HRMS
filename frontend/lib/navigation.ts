import {
  BarChart3, Building2, CalendarCheck, CalendarDays, CheckSquare, ClipboardList, Clock,
  FileText, FolderKanban, History, LayoutDashboard, Lightbulb, Megaphone, ShieldCheck, User, Users,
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
    { label: "Dashboard", href: `${base}/dashboard`, icon: LayoutDashboard },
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
    { label: isAdmin ? "Projects" : "My Projects", href: `${base}/projects`, icon: FolderKanban },
  );

  // Employee-only features
  if (!isAdmin) {
    items.push(
      { label: "Proposals", href: "/employee/proposals", icon: Lightbulb },
    );
  }

  // Admin/Manager features
  if (canUseApproverArea(user)) {
    if (!isAdmin) {
      items.push({ label: "Team Attendance", href: "/admin/attendance", icon: Clock });
    }
    items.push(
      { label: "Proposals", href: "/admin/proposals", icon: Lightbulb },
    );
  }

  // Admin-only features (Phase 4)
  if (isHrAdmin(user)) {
    items.push(
      { label: "Users", href: "/admin/users", icon: Users },
      { label: "Notices", href: "/admin/notices", icon: Megaphone },
      { label: "Audit Log", href: "/admin/audit", icon: Shield },
      { label: "Data Export", href: "/admin/exports", icon: Download },
      { label: "Settings", href: "/admin/settings", icon: Settings },
    );
  }

  items.push({
    label: "My Profile",
    href: isAdmin ? "/admin/profile" : "/employee/profile",
    icon: User,
  });

  return items;
}

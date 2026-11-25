import {
  BarChart3, Building2, CalendarCheck, CalendarDays, ClipboardList, Clock,
  FolderKanban, LayoutDashboard, User, Users, type LucideIcon,
} from "lucide-react";
import { canUseApproverArea, isHrAdmin } from "@/lib/access";
import type { SessionUser } from "@/types/auth";

export interface NavChild { label: string; href: string }

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  disabled?: boolean;        // owned by another module
  children?: NavChild[];
}

export function buildNav(user: SessionUser): NavItem[] {
  const items: NavItem[] = [
    { label: "Dashboard", href: "#", icon: LayoutDashboard, disabled: true },
    { label: "Attendance", href: "#", icon: Clock, disabled: true },
    {
      label: "My Leave", href: "/employee/leave", icon: CalendarCheck,
      children: [
        { label: "Overview", href: "/employee/leave" },
        { label: "Apply for leave", href: "/employee/leave/apply" },
        { label: "My requests", href: "/employee/leave/history" },
        { label: "Calendar", href: "/employee/leave/calendar" },
      ],
    },
  ];

  if (canUseApproverArea(user)) {
    const children: NavChild[] = [
      { label: "Overview", href: "/admin/leave" },
      { label: user.role === "admin" ? "All requests" : "Team requests", href: "/admin/leave/requests" },
      { label: "Calendar", href: "/admin/leave/calendar" },
      { label: "Analytics", href: "/admin/leave/analytics" },
    ];
    if (isHrAdmin(user)) children.push({ label: "Holidays", href: "/admin/leave/holidays" });
    items.push({ label: "Team Leave", href: "/admin/leave", icon: CalendarDays, children });
  }

  items.push(
    { label: "Daily Reports", href: "#", icon: ClipboardList, disabled: true },
    { label: "Departments", href: "#", icon: Building2, disabled: true },
    { label: "My Projects", href: "#", icon: FolderKanban, disabled: true },
  );
  if (isHrAdmin(user)) {
    items.push(
      { label: "Users", href: "#", icon: Users, disabled: true },
      { label: "Reports", href: "#", icon: BarChart3, disabled: true },
    );
  }
  items.push({ label: "My Profile", href: "#", icon: User, disabled: true });
  return items;
}
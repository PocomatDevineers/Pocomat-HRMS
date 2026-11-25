
"use client";

import { AppShell } from "@/components/layout/AppShell";
import type { NavItem } from "@/lib/navigation";
import type { SessionUser } from "@/types/auth";

import {
  LayoutDashboard,
  Users,
  Building2,
  CalendarCheck,
  CalendarDays,
  Clock,
  FileText,
  FolderKanban,
  BriefcaseBusiness,
  Bell,
} from "lucide-react";

// Temporary navigation items for the admin dashboard
const navItems: NavItem[] = [
  {
    label: "Dashboard",
    href: "/",
    icon: LayoutDashboard,
  },
  {
    label: "Employees",
    href: "/admin/employees",
    icon: Users,
  },
  {
    label: "Departments",
    href: "/admin/departments",
    icon: Building2,
  },
  {
    label: "Attendance",
    href: "/admin/attendance",
    icon: CalendarCheck,
  },
  {
    label: "Leave Management",
    href: "/admin/leave",
    icon: CalendarDays,
  },
  {
    label: "Schedules",
    href: "/admin/schedules",
    icon: Clock,
  },
  {
    label: "Holidays",
    href: "/admin/holidays",
    icon: CalendarDays,
  },
  {
    label: "Daily Reports",
    href: "/admin/daily-reports",
    icon: FileText,
  },
  {
    label: "Projects",
    href: "/admin/projects",
    icon: FolderKanban,
  },
  {
    label: "Reports",
    href: "/admin/reports",
    icon: BriefcaseBusiness,
  },
  {
    label: "Notifications",
    href: "/admin/notifications",
    icon: Bell,
  },
];

const currentUser: SessionUser = {
  id: "1",
  email: "mamata@example.com",
  employeeId: "EMP-0001",
  role: "admin",
  mustChangePassword: false,
  firstName: "Mamata",
  lastName: "Thapa",
  fullName: "Mamata Thapa",
  isApprover: true,
};

export default function HomePage() {
  return (
    <AppShell items={navItems} user={currentUser}>
      <div className="space-y-6 py-6">
        {/* Welcome section */}
        <section>
          <h1 className="text-2xl font-bold tracking-tight">
            Welcome back, {currentUser.fullName}!
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Here&apos;s an overview of your HRMS workspace.
          </p>
        </section>

        {/* Dashboard cards */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: "Total Employees",
              value: "120",
              description: "Registered employees",
            },
            {
              title: "Present Today",
              value: "105",
              description: "Employees checked in",
            },
            {
              title: "Pending Leaves",
              value: "8",
              description: "Awaiting approval",
            },
            {
              title: "Departments",
              value: "6",
              description: "Active departments",
            },
          ].map((stat) => (
            <div
              key={stat.title}
              className="rounded-xl border bg-card p-5 shadow-sm"
            >
              <p className="text-sm text-muted-foreground">
                {stat.title}
              </p>
              <p className="mt-2 text-3xl font-bold">{stat.value}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {stat.description}
              </p>
            </div>
          ))}
        </section>

        {/* Main content */}
        <section className="rounded-xl border bg-card p-6 shadow-sm">
          <h2 className="text-lg font-semibold">
            HRMS Dashboard
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Manage employees, departments, attendance, leave requests,
            schedules, and other HR activities from one place.
          </p>
        </section>
      </div>
    </AppShell>
  );
}

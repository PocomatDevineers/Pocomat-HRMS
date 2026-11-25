"use client";

import { AppShell } from "@/components/layout/AppShell";
import { buildNav } from "@/lib/navigation";
import type { SessionUser } from "@/types/auth";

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
  const navItems = buildNav(currentUser);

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
            { title: "Total Employees",  value: "120", description: "Registered employees" },
            { title: "Present Today",    value: "105", description: "Employees checked in" },
            { title: "Pending Leaves",   value: "8",   description: "Awaiting approval" },
            { title: "Departments",      value: "6",   description: "Active departments" },
          ].map((stat) => (
            <div key={stat.title} className="rounded-xl border bg-card p-5 shadow-sm">
              <p className="text-sm text-muted-foreground">{stat.title}</p>
              <p className="mt-2 text-3xl font-bold">{stat.value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{stat.description}</p>
            </div>
          ))}
        </section>

        {/* Main content */}
        <section className="rounded-xl border bg-card p-6 shadow-sm">
          <h2 className="text-lg font-semibold">HRMS Dashboard</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Manage employees, departments, attendance, leave requests,
            schedules, and other HR activities from one place.
          </p>
        </section>
      </div>
    </AppShell>
  );
}

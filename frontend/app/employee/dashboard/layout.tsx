"use client";

import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { buildNav } from "@/lib/navigation";
import type { SessionUser } from "@/types/auth";

const currentUser: SessionUser = {
  id: "10000000-0000-0000-0000-000000000001",
  email: "sneha.gurung@pocomat.com",
  employeeId: "EMP0001",
  role: "employee",
  mustChangePassword: false,
  firstName: "Sneha",
  lastName: "Gurung",
  fullName: "Sneha Gurung",
  isApprover: false,
};

const navItems = buildNav(currentUser);

export default function EmployeeDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense>
      <AppShell items={navItems} user={currentUser}>
        {children}
      </AppShell>
    </Suspense>
  );
}

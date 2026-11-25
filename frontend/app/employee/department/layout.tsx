"use client";

import { AppShell } from "@/components/layout/AppShell";
import { buildNav } from "@/lib/navigation";
import type { SessionUser } from "@/types/auth";

// TODO: replace with real session data from your auth layer
const currentUser: SessionUser = {
  id: "1",
  email: "sneha.gurung@pocomat.com",
  employeeId: "EMP0001",
  role: "employee",
  mustChangePassword: false,
  firstName: "Sneha",
  lastName: "Gurung",
  fullName: "Sneha Gurung",
  isApprover: false,
};

export default function EmployeeDepartmentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const navItems = buildNav(currentUser);

  return (
    <AppShell items={navItems} user={currentUser}>
      {children}
    </AppShell>
  );
}

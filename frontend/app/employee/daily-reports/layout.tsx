"use client";

import { AppShell } from "@/components/layout/AppShell";
import { buildNav } from "@/lib/navigation";
import type { SessionUser } from "@/types/auth";

// TODO: replace with real session data from your auth layer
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

export default function EmployeeDailyReportsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppShell items={buildNav(currentUser)} user={currentUser}>
      {children}
    </AppShell>
  );
}

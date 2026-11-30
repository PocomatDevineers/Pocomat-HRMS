"use client";

import { AppShell } from "@/components/layout/AppShell";
import { buildNav } from "@/lib/navigation";
import type { SessionUser } from "@/types/auth";
import type { ReactNode } from "react";

// TODO: replace with real session data from your auth layer
const currentUser: SessionUser = {
  id: "1",
  email: "employee@pocomat.com",
  employeeId: "EMP0001",
  role: "employee",
  mustChangePassword: false,
  firstName: "John",
  lastName: "Doe",
  fullName: "John Doe",
  isApprover: false,
};

export default function WorkHistoryLayout({ children }: { children: ReactNode }) {
  const navItems = buildNav(currentUser);

  return (
    <AppShell items={navItems} user={currentUser}>
      {children}
    </AppShell>
  );
}

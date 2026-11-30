"use client";

import { AppShell } from "@/components/layout/AppShell";
import { buildNav } from "@/lib/navigation";
import type { SessionUser } from "@/types/auth";
import type { ReactNode } from "react";

// TODO: replace with real session data from your auth layer
const currentUser: SessionUser = {
  id: "2",
  email: "admin@pocomat.com",
  employeeId: "EMP0000",
  role: "admin",
  mustChangePassword: false,
  firstName: "Admin",
  lastName: "",
  fullName: "Admin",
  isApprover: true,
};

export default function AdminProposalsLayout({ children }: { children: ReactNode }) {
  const navItems = buildNav(currentUser);

  return (
    <AppShell items={navItems} user={currentUser}>
      {children}
    </AppShell>
  );
}

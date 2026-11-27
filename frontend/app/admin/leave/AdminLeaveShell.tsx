"use client";

import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { buildNav } from "@/lib/navigation";
import type { SessionUser } from "@/types/auth";

// TODO: replace with real session when auth is wired
const currentUser: SessionUser = {
  id: "00000000-0000-0000-0000-000000000001",
  email: "mamata@pocomat.com",
  employeeId: "EMP0000",
  role: "admin",
  mustChangePassword: false,
  firstName: "Mamata",
  lastName: "Thapa",
  fullName: "Mamata Thapa",
  isApprover: true,
};

const navItems = buildNav(currentUser);

export default function AdminLeaveShell({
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

"use client";

import { AppShell } from "@/components/layout/AppShell";
import { buildNav } from "@/lib/navigation";
import type { SessionUser } from "@/types/auth";

// TODO: replace with real session data from your auth layer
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

export default function AdminDailyReportsLayout({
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

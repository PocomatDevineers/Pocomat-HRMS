"use client";

import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { buildNav } from "@/lib/navigation";
import type { SessionUser } from "@/types/auth";

// Shown only until the browser has loaded the real (mock) user
const PLACEHOLDER_USER: SessionUser = {
  id: "",
  email: "",
  employeeId: "",
  role: "employee",
  mustChangePassword: false,
  firstName: "",
  lastName: "",
  fullName: "",
  isApprover: false,
};

export default function EmployeeProjectsLayout({ children }: { children: React.ReactNode }) {
  const user = useCurrentUser();

  return (
    <Suspense fallback={<div className="p-4">Loading...</div>}>
      <AppShell items={user ? buildNav(user) : []} user={user ?? PLACEHOLDER_USER}>
        {children}
      </AppShell>
    </Suspense>
  );
}
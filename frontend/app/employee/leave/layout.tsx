"use client";

import { Suspense } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { buildNav } from "@/lib/navigation";
import type { SessionUser } from "@/types/auth";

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

interface EmployeeLeaveLayoutProps {
  children: React.ReactNode;
}

export default function EmployeeLeaveLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}


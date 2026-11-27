import type { Metadata } from "next";
import AdminLeaveShell from "./AdminLeaveShell";

export const metadata: Metadata = {
  title: "Leave Management - POCOMAT HRMS",
  description: "Manage team leave requests and analytics",
};

export default function AdminLeaveLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminLeaveShell>{children}</AdminLeaveShell>;
}

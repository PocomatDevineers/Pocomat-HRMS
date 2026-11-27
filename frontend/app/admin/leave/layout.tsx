import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Leave Management - POCOMAT HRMS",
  description: "Manage team leave requests and analytics",
};

interface AdminLeaveLayoutProps {
  children: React.ReactNode;
}

export default function AdminLeaveLayout({ children }: AdminLeaveLayoutProps) {
  return <>{children}</>;
}

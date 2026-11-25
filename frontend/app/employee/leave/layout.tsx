import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My Leave - POCOMAT HRMS",
  description: "Manage your leave requests and view leave history",
};

interface EmployeeLeaveLayoutProps {
  children: React.ReactNode;
}

export default function EmployeeLeaveLayout({ children }: EmployeeLeaveLayoutProps) {
  return <>{children}</>;
}

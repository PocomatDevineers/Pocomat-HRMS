import type { Metadata } from "next";
import EmployeeLeaveShell from "./EmployeeLeaveShell";

export const metadata: Metadata = {
  title: "My Leave - POCOMAT HRMS",
  description: "Manage your leave requests and view leave history",
};

export default function EmployeeLeaveLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <EmployeeLeaveShell>{children}</EmployeeLeaveShell>;
}

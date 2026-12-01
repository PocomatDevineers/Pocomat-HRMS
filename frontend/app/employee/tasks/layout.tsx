import { EmployeeShell } from "@/components/layout/EmployeeShell";

export default function EmployeeTasksLayout({ children }: { children: React.ReactNode }) {
  return <EmployeeShell>{children}</EmployeeShell>;
}
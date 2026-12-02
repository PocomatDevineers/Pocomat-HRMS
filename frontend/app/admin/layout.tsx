// app/admin/layout.tsx
import { EmployeeShell } from "@/components/layout/EmployeeShell";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <EmployeeShell>{children}</EmployeeShell>;
}
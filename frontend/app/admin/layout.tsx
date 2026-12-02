import { Suspense } from "react";
import { EmployeeShell } from "@/components/layout/EmployeeShell";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <EmployeeShell area="admin">{children}</EmployeeShell>
    </Suspense>
  );
}

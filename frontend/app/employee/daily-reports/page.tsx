"use client";

import { DailyReportsClient } from "@/components/daily-report/DailyReportsClient";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import type { ReportUser } from "@/types/dailyReport";

export default function EmployeeDailyReportsPage() {
  const user = useCurrentUser();
  if (!user) return <div className="p-6 text-sm text-muted-foreground">Loading...</div>;

  const currentUser: ReportUser = {
    id: user.id,
    email: user.email,
    employeeId: user.employeeId,
    role: user.role,
    firstName: user.firstName,
    lastName: user.lastName,
    fullName: user.fullName,
  };

  return <DailyReportsClient variant="employee" currentUser={currentUser} />;
}

"use client";

import { useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import EmployeeDashboardClient from "./EmployeeDashboardClient";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useMyBalance } from "@/hooks/useMyBalance";
import { mockUserProfile } from "@/mocks/profileMockApi";
import { mockReports } from "@/mocks/reportMockApi";
import type { LeaveBalance } from "@/types/leave";

// Shape the dashboard component expects (decimal strings, like the backend serializer)
function toDashboardBalance(b: LeaveBalance) {
  return {
    id: b.id,
    leave_type: {
      id: b.leaveType.id,
      name: b.leaveType.name,
      code: b.leaveType.code,
      is_paid: b.leaveType.isPaid,
    },
    year: b.year,
    allocated_days: String(b.allocatedDays),
    used_days: String(b.usedDays),
    pending_days: String(b.pendingDays),
    remaining_days: String(b.remainingDays),
  };
}

export default function EmployeeDashboardPage() {
  const router = useRouter();
  const sessionUser = useCurrentUser();
  const year = new Date().getFullYear();
  const { data: balances } = useMyBalance(String(year)); // real: GET me/leave-balances

  // Redirect admins to admin dashboard
  useEffect(() => {
    if (sessionUser?.role === "admin") {
      router.push("/admin/dashboard");
    }
  }, [sessionUser, router]);

  // TODO: profile, departments and reports still come from mocks until those modules have real endpoints.
  // Only the identity fields are overridden with the signed-in user so the greeting is correct.
  const user = useMemo(() => {
    if (!sessionUser) return mockUserProfile;
    return {
      ...mockUserProfile,
      id: sessionUser.id,
      email: sessionUser.email,
      employee_id: sessionUser.employeeId,
      profile: mockUserProfile.profile
        ? {
            ...mockUserProfile.profile,
            first_name: sessionUser.firstName || mockUserProfile.profile.first_name,
            last_name: sessionUser.lastName,
          }
        : mockUserProfile.profile,
    };
  }, [sessionUser]);

  const leaveBalances = useMemo(
    () => (balances ?? []).filter((b) => b.leaveType.tracksBalance).map(toDashboardBalance),
    [balances],
  );

  // Don't render if we're redirecting
  if (sessionUser?.role === "admin") {
    return <div className="p-4">Redirecting to admin dashboard...</div>;
  }

  return (
    <EmployeeDashboardClient
      user={user}
      leaveBalances={leaveBalances as any}
      pendingLeaveCount={Math.round((balances ?? []).reduce((s, b) => s + b.pendingDays, 0)) > 0 ? 1 : 0}
      recentReports={mockReports.slice(0, 3) as any}
    />
  );
}

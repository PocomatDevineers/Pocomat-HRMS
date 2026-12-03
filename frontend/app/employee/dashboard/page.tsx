"use client";

import { useCallback, useEffect, useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import { usePolicy } from "@/hooks/usePolicy";
import { isMockMode } from "@/lib/auth";
import { getBusinessTodayIso } from "@/lib/dates";
import { getErrorMessage } from "@/lib/errorHelpers";
import { mockUserProfile } from "@/mocks/profileMockApi";
import { attendanceService } from "@/services/attendanceService";
import { dailyReportService } from "@/services/dailyReportService";
import { leaveService } from "@/services/leaveService";
import { getMyProfile } from "@/services/profileService";
import type { AttendanceDay } from "@/types/attendance";
import type { DailyReport } from "@/types/dailyReport";
import type { LeaveBalance } from "@/types/leave";
import type { UserProfile } from "@/types/profile";
import EmployeeDashboardClient from "./EmployeeDashboardClient";

export default function EmployeeDashboardPage() {
  const { policy } = usePolicy();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [leaveBalances, setLeaveBalances] = useState<LeaveBalance[]>([]);
  const [pendingLeaveCount, setPendingLeaveCount] = useState(0);
  const [recentReports, setRecentReports] = useState<DailyReport[]>([]);
  const [todayAttendance, setTodayAttendance] = useState<AttendanceDay | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      if (isMockMode()) {
        const [balances, pending, reports] = await Promise.all([
          leaveService.getMyBalances(),
          leaveService.getMyRequests({ status: "PENDING", pageSize: 1 }),
          dailyReportService.getMyReports({ pageSize: 3 }),
        ]);
        setUser(mockUserProfile);
        setLeaveBalances(balances);
        setPendingLeaveCount(pending.count);
        setRecentReports(reports.results);
        setTodayAttendance(null);
        return;
      }

      const todayIso = getBusinessTodayIso(policy.business_timezone);
      const [me, balances, pending, reports, att] = await Promise.all([
        getMyProfile(),
        leaveService.getMyBalances().catch(() => [] as LeaveBalance[]),
        leaveService
          .getMyRequests({ status: "PENDING", pageSize: 1 })
          .catch(() => ({ count: 0, results: [], page: 1, pageSize: 1 })),
        dailyReportService
          .getMyReports({ pageSize: 3 })
          .catch(() => ({ count: 0, results: [], page: 1, pageSize: 3 })),
        attendanceService
          .getMyAttendance({ date_from: todayIso, date_to: todayIso, page_size: 1 })
          .catch(() => ({ count: 0, next: null, previous: null, results: [] as AttendanceDay[] })),
      ]);

      setUser(me);
      setLeaveBalances(balances);
      setPendingLeaveCount(pending.count);
      setRecentReports(reports.results);
      setTodayAttendance(att.results[0] ?? null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [policy.business_timezone]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return <ErrorState message={error} onRetry={load} />;
  }

  if (loading || !user) {
    return <div className="p-6 text-sm text-muted-foreground">Loading dashboard...</div>;
  }

  return (
    <EmployeeDashboardClient
      user={user}
      leaveBalances={leaveBalances}
      pendingLeaveCount={pendingLeaveCount}
      recentReports={recentReports}
      todayAttendance={todayAttendance}
    />
  );
}

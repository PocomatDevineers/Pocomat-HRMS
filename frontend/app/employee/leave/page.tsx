"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/shared/pageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { LeaveBalanceGrid } from "@/components/leave/LeaveBalanceGrid";
import { LeaveStatsCards } from "@/components/leave/LeaveStatsCards";
import { UpcomingHolidays } from "@/components/leave/UpcomingHolidays";
import { LeaveRequestTable } from "@/components/leave/LeaveRequestTable";
import { Button } from "@/components/ui/button";
import { useMyRequests } from "@/hooks/useMyRequests";
import { parseISO } from "@/lib/dates";
import type { LeaveListParams } from "@/types/leave";

export default function EmployeeLeavePage() {
  const router = useRouter();
  const [currentYear, setCurrentYear] = useState<number | null>(null);

  useEffect(() => {
    setCurrentYear(new Date().getFullYear());
  }, []);

  // Memoised so the hooks receive the same objects between renders
  const recentParams: LeaveListParams = useMemo(
    () => ({ page: 1, pageSize: 5, year: currentYear || undefined }),
    [currentYear]
  );
  const pendingParams: LeaveListParams = useMemo(
    () => ({ page: 1, pageSize: 1, year: currentYear || undefined, status: "PENDING" }),
    [currentYear]
  );
  const approvedParams: LeaveListParams = useMemo(
    () => ({ page: 1, pageSize: 100, year: currentYear || undefined, status: "APPROVED" }),
    [currentYear]
  );

  const { data: recent, loading, error, reload } = useMyRequests(recentParams);
  const { data: pending } = useMyRequests(pendingParams);
  const { data: approved } = useMyRequests(approvedParams);

  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    setToday(now);
  }, []);

  const stats = {
    pending: pending?.count,
    approvedThisYear: approved?.count,
    upcomingApproved: today ? approved?.results.filter((r) => parseISO(r.startDate) >= today).length : 0,
  };

  const renderRecent = () => {
    if (loading) {
      return <div className="h-64 animate-pulse rounded-lg bg-muted" />;
    }

    if (error) {
      return <ErrorState error={error} onRetry={reload} />;
    }

    if (!recent || recent.results.length === 0) {
      return (
        <EmptyState
          message="No leave requests"
          description="You haven't made any requests this year."
        />
      );
    }

    return (
      <LeaveRequestTable
        requests={recent.results}
        onView={(request) => router.push(`/employee/leave/history/${request.id}`)}
      />
    );
  };

  return (
    <div className="space-y-6 w-full">
      <PageHeader
        title="My Leave"
        description="View your leave balances and manage requests"
        actions={
          <Button onClick={() => router.push("/employee/leave/apply")} className="gap-2">
            <Plus className="h-4 w-4" />
            Apply for Leave
          </Button>
        }
      />

      <div className="mt-2">
        <LeaveStatsCards variant="employee" stats={stats} />
      </div>

      <LeaveBalanceGrid />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">Recent Requests</h2>
            <Button variant="ghost" size="sm" onClick={() => router.push("/employee/leave/history")}>
              View All
            </Button>
          </div>
          {renderRecent()}
        </div>

        <UpcomingHolidays limit={5} />
      </div>
    </div>
  );
}
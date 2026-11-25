"use client";

import { PageHeader } from "@/components/shared/pageHeader";
import { LeaveBalanceGrid } from "@/components/leave/LeaveBalanceGrid";
import { LeaveStatsCards } from "@/components/leave/LeaveStatsCards";
import { UpcomingHolidays } from "@/components/leave/UpcomingHolidays";
import { LeaveRequestTable } from "@/components/leave/LeaveRequestTable";
import { Button } from "@/components/ui/button";
import { useMyRequests } from "@/hooks/useMyRequests";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { parseISODate } from "@/lib/dates";

export default function EmployeeLeavePage() {
  const router = useRouter();
  const currentYear = new Date().getFullYear();

  // Fetch recent requests for quick view
  const { data: recentRequests, loading } = useMyRequests({
    page: 1,
    pageSize: 5,
    year: currentYear,
  });

  // Compute stats for employee variant
  const stats = useMemo(() => {
    if (!recentRequests) return {};

    const pending = recentRequests.results.filter((r) => r.status === "PENDING").length;
    const approvedThisYear = recentRequests.results.filter((r) => r.status === "APPROVED").length;

    // Upcoming approved: approved requests with start date in the future
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const upcomingApproved = recentRequests.results.filter(
      (r) => r.status === "APPROVED" && parseISODate(r.startDate) >= today
    ).length;

    return {
      pending,
      approvedThisYear,
      upcomingApproved,
      // Note: totalRemainingDays would need to sum all balances - omitted here for simplicity
    };
  }, [recentRequests]);

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <PageHeader
        title="My Leave"
        description="View your leave balances and manage requests"
        action={
          <Button onClick={() => router.push("/employee/leave/apply")} className="gap-2">
            <Plus className="h-4 w-4" />
            Apply for Leave
          </Button>
        }
      />

      {/* Stats cards */}
      <LeaveStatsCards variant="employee" stats={stats} />

      {/* Leave balances */}
      <LeaveBalanceGrid />

      {/* Two column grid: Recent requests + Upcoming holidays */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">Recent Requests</h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push("/employee/leave/history")}
            >
              View All
            </Button>
          </div>
          <LeaveRequestTable
            rows={recentRequests?.results ?? []}
            variant="employee"
            basePath="/employee/leave/history"
            loading={loading}
          />
        </div>

        <UpcomingHolidays limit={5} />
      </div>
    </div>
  );
}

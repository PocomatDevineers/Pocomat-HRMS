"use client";

import { useRouter } from "next/navigation";
import { BarChart3, CalendarClock, CalendarDays } from "lucide-react";
import { PageHeader } from "@/components/shared/pageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { LeaveStatsCards } from "@/components/leave/LeaveStatsCards";
import { LeaveRequestTable } from "@/components/leave/LeaveRequestTable";
import { Button } from "@/components/ui/button";
import { useAdminRequests } from "@/hooks/useAdminRequests";
import type { LeaveListParams } from "@/types/leave";

// Defined outside the component so the objects stay the same between renders
const PENDING_PARAMS: LeaveListParams = { status: "PENDING", page: 1, pageSize: 10 };
const ALL_PARAMS: LeaveListParams = { page: 1, pageSize: 1 };
const APPROVED_PARAMS: LeaveListParams = { status: "APPROVED", page: 1, pageSize: 1 };
const REJECTED_PARAMS: LeaveListParams = { status: "REJECTED", page: 1, pageSize: 1 };

export default function AdminLeavePage() {
  const router = useRouter();

  const {
    data: pendingRequests,
    loading: pendingLoading,
    error: pendingError,
    reload: reloadPending,
  } = useAdminRequests(PENDING_PARAMS);

  // Only the total count is used from these three
  const { data: allRequests } = useAdminRequests(ALL_PARAMS);
  const { data: approvedRequests } = useAdminRequests(APPROVED_PARAMS);
  const { data: rejectedRequests } = useAdminRequests(REJECTED_PARAMS);

  const stats = {
    total: allRequests?.count,
    pending: pendingRequests?.count,
    approved: approvedRequests?.count,
    rejected: rejectedRequests?.count,
  };

  const renderPending = () => {
    if (pendingLoading) {
      return <div className="h-64 animate-pulse rounded-lg bg-muted" />;
    }

    if (pendingError) {
      return <ErrorState error={pendingError} onRetry={reloadPending} />;
    }

    if (!pendingRequests || pendingRequests.results.length === 0) {
      return (
        <EmptyState
          message="No pending requests"
          description="There is nothing to review right now."
        />
      );
    }

    return (
      <LeaveRequestTable
        requests={pendingRequests.results}
        showRequester
        onView={(request) => router.push(`/admin/leave/requests/${request.id}`)}
      />
    );
  };

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <PageHeader
        title="Leave Management"
        description="View team leave requests and balances (HR administrators approve or reject)"
      />

      <LeaveStatsCards variant="admin" stats={stats} />

      {/* Quick actions */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Button
          variant="outline"
          className="h-auto flex-col gap-3 p-6"
          onClick={() => router.push("/admin/leave/requests?status=PENDING")}
        >
          <CalendarClock className="h-8 w-8 text-primary" />
          <div className="space-y-1 text-center">
            <div className="font-semibold">Pending Requests</div>
            <div className="text-sm text-muted-foreground">
              {stats.pending ?? 0} awaiting review
            </div>
          </div>
        </Button>

        <Button
          variant="outline"
          className="h-auto flex-col gap-3 p-6"
          onClick={() => router.push("/admin/leave/calendar")}
        >
          <CalendarDays className="h-8 w-8 text-primary" />
          <div className="space-y-1 text-center">
            <div className="font-semibold">Team Calendar</div>
            <div className="text-sm text-muted-foreground">View all approved leave</div>
          </div>
        </Button>

        <Button
          variant="outline"
          className="h-auto flex-col gap-3 p-6"
          onClick={() => router.push("/admin/leave/analytics")}
        >
          <BarChart3 className="h-8 w-8 text-primary" />
          <div className="space-y-1 text-center">
            <div className="font-semibold">Analytics</div>
            <div className="text-sm text-muted-foreground">View insights and reports</div>
          </div>
        </Button>
      </div>

      {/* Pending requests table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">Pending Requests</h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/admin/leave/requests?status=PENDING")}
          >
            View All
          </Button>
        </div>
        {renderPending()}
      </div>
    </div>
  );
}
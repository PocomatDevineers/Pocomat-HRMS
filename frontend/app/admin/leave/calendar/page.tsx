"use client";

import { useCallback } from "react";
import { PageHeader } from "@/components/shared/pageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { LeaveCalendar } from "@/components/leave/LeaveCalendar";
import { useAsync } from "@/hooks/useAsync";
import { leaveService } from "@/services/leaveService";
import type { LeaveRequest } from "@/types/leave";

const PAGE_SIZE = 100;
const MAX_PAGES = 20;

async function fetchApprovedRequests() {
  const requests: LeaveRequest[] = [];

  for (let page = 1; page <= MAX_PAGES; page++) {
    const data = await leaveService.getTeamRequests({
      status: "APPROVED",
      page,
      pageSize: PAGE_SIZE,
    });
    requests.push(...data.results);
    if (data.results.length === 0 || requests.length >= data.count) break;
  }

  return requests;
}

export default function AdminCalendarPage() {
  const fetchRequests = useCallback(() => fetchApprovedRequests(), []);
  const { data, loading, error, reload } = useAsync<LeaveRequest[]>(fetchRequests);

  const renderCalendar = () => {
    if (loading) {
      return <div className="h-[400px] animate-pulse rounded-lg bg-muted" />;
    }

    if (error) {
      return <ErrorState error={error} onRetry={reload} />;
    }

    return <LeaveCalendar requests={data ?? []} />;
  };

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <PageHeader
        title="Team Leave Calendar"
        description="View all approved team leave on the calendar"
      />

      {renderCalendar()}
    </div>
  );
}
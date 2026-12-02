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

// Loads the user's own requests, keeping only approved and pending ones
async function fetchMyCalendarRequests() {
  const requests: LeaveRequest[] = [];

  for (let page = 1; page <= MAX_PAGES; page++) {
    const data = await leaveService.getMyRequests({ page, pageSize: PAGE_SIZE });
    requests.push(...data.results);
    if (data.results.length === 0 || requests.length >= data.count) break;
  }

  return requests.filter((r) => r.status === "APPROVED" || r.status === "PENDING");
}

export default function EmployeeCalendarPage() {
  const fetchRequests = useCallback(() => fetchMyCalendarRequests(), []);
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
        title="Leave Calendar"
        description="View your approved and pending leave on the calendar"
      />

      {renderCalendar()}
    </div>
  );
}
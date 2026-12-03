"use client";

import { Suspense, useCallback, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/shared/pageHeader";
import { LeaveRequestTable } from "@/components/leave/LeaveRequestTable";
import { LeaveFilters } from "@/components/leave/LeaveFilters";
import { DataPagination } from "@/components/shared/DataPagination";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import { useAdminRequests } from "@/hooks/useAdminRequests";
import { useAsync } from "@/hooks/useAsync";
import { leaveService } from "@/services/leaveService";
import type { LeaveListParams, LeaveStatus, LeaveType } from "@/types/leave";

function AdminRequestsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // The URL is the only source of truth for filters
  const filters: LeaveListParams = useMemo(
    () => ({
      page: Number(searchParams.get("page")) || 1,
      pageSize: 20,
      status: (searchParams.get("status") as LeaveStatus) || undefined,
      leaveTypeId: searchParams.get("leaveType") || undefined,
      from: searchParams.get("from") || undefined,
      to: searchParams.get("to") || undefined,
      year: Number(searchParams.get("year")) || undefined,
      userId: searchParams.get("user") || undefined,
    }),
    [searchParams]
  );

  const { data, loading, error, reload } = useAdminRequests(filters);

  const fetchLeaveTypes = useCallback(() => leaveService.getLeaveTypes(), []);
  const { data: leaveTypes } = useAsync<LeaveType[]>(fetchLeaveTypes);

  const handleFiltersChange = useCallback(
    (next: LeaveListParams) => {
      const params = new URLSearchParams();
      if (next.page && next.page > 1) params.set("page", String(next.page));
      if (next.status) params.set("status", next.status);
      if (next.leaveTypeId) params.set("leaveType", next.leaveTypeId);
      if (next.from) params.set("from", next.from);
      if (next.to) params.set("to", next.to);
      if (next.year) params.set("year", String(next.year));
      if (next.userId) params.set("user", next.userId);

      const query = params.toString();
      router.push(`/admin/leave/requests${query ? `?${query}` : ""}`, {
        scroll: false,
      });
    },
    [router]
  );

  const renderResults = () => {
    if (loading) {
      return <div className="h-64 animate-pulse rounded-lg bg-muted" />;
    }

    if (error) {
      return <ErrorState error={error} onRetry={reload} />;
    }

    if (!data || data.results.length === 0) {
      return (
        <EmptyState
          message="No leave requests found"
          description="Try changing the filters."
        />
      );
    }

    return (
      <>
        <LeaveRequestTable
          requests={data.results}
          showRequester
          onView={(request) => router.push(`/admin/leave/requests/${request.id}`)}
        />
        <DataPagination
          page={data.page}
          pageSize={data.pageSize}
          count={data.count}
          onPageChange={(page) => handleFiltersChange({ ...filters, page })}
        />
      </>
    );
  };

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <PageHeader
        title="Leave Requests"
        description="View team leave requests (HR administrators approve or reject)"
      />

      <LeaveFilters
        filters={filters}
        leaveTypes={leaveTypes ?? []}
        showDateRangeFilter
        onFiltersChange={(next) => handleFiltersChange({ ...next, page: 1 })}
      />

      {renderResults()}
    </div>
  );
}

export default function AdminRequestsPage() {
  return (
    <Suspense fallback={<div className="p-4">Loading...</div>}>
      <AdminRequestsContent />
    </Suspense>
  );
}
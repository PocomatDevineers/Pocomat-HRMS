"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAsync } from "@/hooks/useAsync";
import {
  computeEmployeeSummary,
  computeLeaveTypeDistribution,
  computeMonthlyRequests,
  computeStatusDistribution,
  downloadCSV,
  generateMonthlyRequestCSV,
} from "@/lib/leaveAnalytics";
import { leaveService } from "@/services/leaveService";
import type { LeaveRequest } from "@/types/leave";
import { DepartmentUsageCard } from "./DepartmentUsageCard";
import { EmployeeSummaryTable } from "./EmployeeSummaryTable";
import { LeaveTypeDistributionTable } from "./LeaveTypeDistributionTable";
import { MonthlyRequestsChart } from "./MonthlyRequestsChart";
import { StatusDistributionChart } from "./StatusDistributionChart";

interface AnalyticsDashboardProps {
  className?: string;
}

const YEARS_BACK = 3;
const YEARS_AHEAD = 1;
const PAGE_SIZE = 100;
const MAX_PAGES = 20;

async function fetchYearRequests(year: number) {
  const requests: LeaveRequest[] = [];
  let total = 0;

  for (let page = 1; page <= MAX_PAGES; page++) {
    const data = await leaveService.getTeamRequests({
      page,
      pageSize: PAGE_SIZE,
      from: `${year}-01-01`,
      to: `${year}-12-31`,
    });
    requests.push(...data.results);
    total = data.count;
    if (data.results.length === 0 || requests.length >= total) break;
  }

  return { requests, total };
}

/**
 * Analytics computed in the browser from the team requests the user can access.
 * Admins see everyone; department managers see their managed departments only.
 */
export function AnalyticsDashboard({ className = "" }: AnalyticsDashboardProps) {
  const [currentYear, setCurrentYear] = useState<number | null>(null);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);

  // Initialize current year on mount to avoid prerender issues
  useEffect(() => {
    const year = new Date().getFullYear();
    setCurrentYear(year);
    setSelectedYear(year);
  }, []);

  const yearItems = useMemo(
    () => {
      if (!currentYear) return [];
      return Array.from(
        { length: YEARS_BACK + YEARS_AHEAD + 1 },
        (_, i) => currentYear - YEARS_BACK + i,
      ).map((year) => ({ value: String(year), label: String(year) }));
    },
    [currentYear],
  );

  // Base UI Select can send null when nothing is selected, so ignore it
  const handleYearChange = useCallback((value: string | null) => {
    if (value) setSelectedYear(Number(value));
  }, []);

  const fetchRequests = useCallback(() => {
    if (!selectedYear) return Promise.resolve({ requests: [], total: 0 });
    return fetchYearRequests(selectedYear);
  }, [selectedYear]);
  const { data, loading, error, reload } = useAsync(fetchRequests);

  const requests = useMemo(() => data?.requests ?? [], [data]);
  const total = data?.total ?? 0;
  const truncated = total > requests.length;

  const monthlyData = useMemo(
    () => {
      if (!selectedYear) return [];
      return computeMonthlyRequests(requests, selectedYear);
    },
    [requests, selectedYear],
  );
  const statusData = useMemo(() => computeStatusDistribution(requests), [requests]);
  const leaveTypeData = useMemo(() => computeLeaveTypeDistribution(requests), [requests]);
  const employeeData = useMemo(() => computeEmployeeSummary(requests), [requests]);

  const handleExportMonthly = useCallback(() => {
    if (!selectedYear) return;
    const csv = generateMonthlyRequestCSV(monthlyData, selectedYear);
    downloadCSV(csv, `monthly-requests-${selectedYear}.csv`);
  }, [monthlyData, selectedYear]);

  const hasError = error !== null;

  return (
    <div className={className}>
      {/* Header with year selector and export */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground md:text-xl">Leave analytics</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Computed in the browser from the requests you can access. A dedicated analytics
            endpoint is recommended.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={handleExportMonthly}
            disabled={loading || hasError || requests.length === 0}
            className="h-11 gap-2 md:h-9"
          >
            <Download className="h-4 w-4" />
            Export monthly
          </Button>

          <Select
            items={yearItems}
            value={selectedYear ? String(selectedYear) : ""}
            onValueChange={handleYearChange}
            disabled={loading || !selectedYear}
          >
            <SelectTrigger className="w-30" aria-label="Select year">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Warning: only when rows were actually left out */}
      {!loading && !hasError && truncated && (
        <div
          role="status"
          className="mb-6 flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="flex-1">
            <p className="font-medium text-foreground">Data limited</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Showing {requests.length.toLocaleString()} of {total.toLocaleString()} requests. The
              figures below are incomplete.
            </p>
          </div>
        </div>
      )}

      {/* Loading skeleton */}
      {(loading || !selectedYear) && (
        <div className="space-y-6" aria-busy="true">
          <div className="h-[300px] animate-pulse rounded-xl bg-muted" />
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="h-[300px] animate-pulse rounded-xl bg-muted" />
            <div className="h-[300px] animate-pulse rounded-xl bg-muted" />
          </div>
        </div>
      )}

      {/* Error state */}
      {hasError && !loading && <ErrorState error={error} onRetry={reload} />}

      {/* Empty state */}
      {!loading && !hasError && requests.length === 0 && (
        <EmptyState
          message="No leave requests"
          description={`There are no leave requests for ${selectedYear}.`}
        />
      )}

      {/* Analytics content */}
      {!loading && !hasError && requests.length > 0 && selectedYear && (
        <div className="space-y-6">
          <MonthlyRequestsChart data={monthlyData} year={selectedYear} />

          <div className="grid gap-6 lg:grid-cols-2">
            <StatusDistributionChart data={statusData} />
            <LeaveTypeDistributionTable data={leaveTypeData} />
          </div>

          <DepartmentUsageCard
            dateFrom={`${selectedYear}-01-01`}
            dateTo={`${selectedYear}-12-31`}
          />

          <EmployeeSummaryTable data={employeeData} year={selectedYear} />
        </div>
      )}
    </div>
  );
}
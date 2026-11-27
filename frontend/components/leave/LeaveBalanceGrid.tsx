"use client";

import { useState, useCallback } from "react";
import { LeaveBalanceCard } from "./LeaveBalanceCard";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { useMyBalance } from "@/hooks/useMyBalance";
import { getErrorMessage } from "@/lib/errorHelpers";
import { CalendarOff } from "lucide-react";

interface LeaveBalanceGridProps {
  className?: string;
}

/**
 * Grid wrapper for leave balances with year selector.
 * Only shows leave types where tracksBalance is true.
 * Includes skeleton, empty, and error states.
 */
export function LeaveBalanceGrid({ className = "" }: LeaveBalanceGridProps) {
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);

  const { data: balances, loading, error, reload } = useMyBalance(selectedYear);

  // Filter only tracked balances
  const trackedBalances = balances?.filter((b) => b.leaveType.tracksBalance) ?? [];

  // Year options: current year ± 2
  const yearOptions = Array.from({ length: 5 }, (_, i) => currentYear - 2 + i).map(
    (year) => ({
      value: String(year),
      label: String(year),
    })
  );

  const handleYearChange = useCallback((value: string | null) => {
    if (value) setSelectedYear(Number(value));
  }, []);

  const handleRetry = useCallback(() => {
    reload();
  }, [reload]);

  return (
    <div className={className}>
      {/* Year selector */}
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-medium text-muted-foreground">Leave Balances</h3>
        <Select value={String(selectedYear)} onValueChange={handleYearChange} disabled={loading}>
          <SelectTrigger className="w-[120px]">
            <SelectValue placeholder="Select year" />
          </SelectTrigger>
          <SelectContent>
            {yearOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Loading skeleton */}
      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-6">
                <div className="mb-4 h-5 w-32 rounded bg-muted" />
                <div className="mb-2 h-8 w-20 rounded bg-muted" />
                <div className="mb-3 h-2 w-full rounded bg-muted" />
                <div className="grid grid-cols-3 gap-3">
                  <div className="h-10 rounded bg-muted" />
                  <div className="h-10 rounded bg-muted" />
                  <div className="h-10 rounded bg-muted" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Error state */}
      {Boolean(error) && !loading && (
        <ErrorState
          error={error}
          message={getErrorMessage(error)}
          onRetry={handleRetry}
        />
      )}

      {/* Empty state */}
      {!loading && !error && trackedBalances.length === 0 && (
        <EmptyState
          icon={CalendarOff}
          message="No tracked balances for this year"
          description="You don't have any leave types with balance tracking for the selected year."
        />
      )}

      {/* Balance cards */}
      {!loading && !error && trackedBalances.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {trackedBalances.map((balance) => (
            <LeaveBalanceCard key={balance.id} balance={balance} />
          ))}
        </div>
      )}
    </div>
  );
}

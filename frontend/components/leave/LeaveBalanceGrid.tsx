"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarOff } from "lucide-react";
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
import { LeaveBalanceCard } from "./LeaveBalanceCard";

interface LeaveBalanceGridProps {
  className?: string;
}

// Selectable years: two back, one ahead. Change here if the company needs more.
const YEARS_BACK = 2;
const YEARS_AHEAD = 1;

/**
 * Grid wrapper for the current user's leave balances with a year selector.
 * Shows only leave types where tracksBalance is true.
 * Includes skeleton, empty and error states.
 */
export function LeaveBalanceGrid({ className = "" }: LeaveBalanceGridProps) {
  const [currentYear, setCurrentYear] = useState<number | null>(null);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);

  useEffect(() => {
    const year = new Date().getFullYear();
    setCurrentYear(year);
    setSelectedYear(year);
  }, []);

  // TODO: confirm the reload function name in hooks/useAsync.ts (reload vs refetch)
  const { data: balances, loading, error, reload } = useMyBalance(selectedYear || undefined);

  // `error` is typed unknown, so `error && <JSX/>` is not renderable. Use a boolean instead.
  const hasError = error != null;

  const trackedBalances = useMemo(
    () => (balances ?? []).filter((b) => b.leaveType.tracksBalance),
    [balances],
  );
  const hasCards = trackedBalances.length > 0;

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

  const handleRetry = useCallback(() => {
    reload();
  }, [reload]);

  return (
    <div className={className}>
      {/* Header with year selector */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-sm font-medium text-muted-foreground">Leave balances</h3>
        <Select items={yearItems} value={String(selectedYear)} onValueChange={handleYearChange}>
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

      {/* Loading skeleton: first load only; on a year change the old cards stay, dimmed */}
      {loading && !hasCards && !hasError && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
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
      {hasError && !loading && <ErrorState error={error} onRetry={handleRetry} />}

      {/* Empty state: `icon` takes the component itself, not a rendered element */}
      {!loading && !hasError && !hasCards && (
        <EmptyState
          icon={CalendarOff}
          message={`No tracked leave balances for ${selectedYear}`}
          description="Leave balances are allocated by an administrator."
        />
      )}

      {/* Balance cards */}
      {!hasError && hasCards && (
        <div
          className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${loading ? "opacity-60" : ""}`}
          aria-busy={loading}
        >
          {trackedBalances.map((balance) => (
            <LeaveBalanceCard key={balance.id} balance={balance} />
          ))}
        </div>
      )}
    </div>
  );
}
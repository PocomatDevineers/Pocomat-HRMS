"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { addMonths, format, subMonths } from "date-fns";
import { CalendarOff } from "lucide-react";
import { LeaveBalanceCard } from "@/components/leave/LeaveBalanceCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMyBalance } from "@/hooks/useMyBalance";
import { usePolicy } from "@/hooks/usePolicy";
import { getBusinessMonthIso, parseISO } from "@/lib/dates";
import { getErrorMessage } from "@/lib/errorHelpers";

interface LeaveBalanceGridProps {
  className?: string;
}

const MONTHS_BACK = 5;
const MONTHS_AHEAD = 2;

export function LeaveBalanceGrid({ className = "" }: LeaveBalanceGridProps) {
  const { policy } = usePolicy();
  const [baseDate, setBaseDate] = useState<Date | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);

  useEffect(() => {
    const monthIso = getBusinessMonthIso(policy.business_timezone);
    setBaseDate(parseISO(`${monthIso}-01`));
    setSelectedMonth((prev) => prev ?? monthIso);
  }, [policy.business_timezone]);

  const { data: balances, loading, error, reload } = useMyBalance(selectedMonth ?? undefined);

  const hasError = error != null;

  const trackedBalances = useMemo(
    () => (balances ?? []).filter((b) => b.leaveType.tracksBalance),
    [balances],
  );
  const hasCards = trackedBalances.length > 0;

  const monthItems = useMemo(() => {
    if (!baseDate) return [];
    const items: Array<{ value: string; label: string }> = [];
    for (let offset = -MONTHS_BACK; offset <= MONTHS_AHEAD; offset++) {
      const d = offset < 0 ? subMonths(baseDate, -offset) : addMonths(baseDate, offset);
      items.push({ value: format(d, "yyyy-MM"), label: format(d, "MMM yyyy") });
    }
    return items;
  }, [baseDate]);

  const handleMonthChange = useCallback((value: string | null) => {
    if (value) setSelectedMonth(value);
  }, []);

  return (
    <div className={className}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-sm font-medium text-muted-foreground">Monthly leave balances</h3>
        <Select
          items={monthItems}
          value={selectedMonth}
          onValueChange={handleMonthChange}
        >
          <SelectTrigger className="w-36" aria-label="Select month">
            <SelectValue placeholder="Current month" />
          </SelectTrigger>
          <SelectContent>
            {monthItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading && !hasCards && !hasError ? (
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
      ) : null}

      {hasError && !loading ? (
        <ErrorState error={error} message={getErrorMessage(error)} onRetry={reload} />
      ) : null}

      {!loading && !hasError && !hasCards ? (
        <EmptyState
          icon={CalendarOff}
          message={`No tracked leave balances for ${selectedMonth ?? "this month"}`}
          description="Monthly leave balances are allocated automatically for active staff."
        />
      ) : null}

      {!hasError && hasCards ? (
        <div
          className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${loading ? "opacity-60" : ""}`}
          aria-busy={loading}
        >
          {trackedBalances.map((balance) => (
            <LeaveBalanceCard key={balance.id} balance={balance} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

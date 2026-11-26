"use client";

import type { ReactElement } from "react";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useHolidays } from "@/hooks/useHolidays";
import { CalendarDays, CalendarOff } from "lucide-react";
import { parseISO, formatDate } from "@/lib/dates";
import { differenceInDays } from "date-fns";

interface UpcomingHolidaysProps {
  limit?: number;
  className?: string;
}

/**
 * Displays next few upcoming holidays with countdown.
 * Shows date, name, and "in N days" text.
 */
export function UpcomingHolidays({ limit = 5, className = "" }: UpcomingHolidaysProps) {
  const { data: holidays, loading, error, reload } = useHolidays();

  // Filter and sort upcoming holidays
  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    setToday(now);
  }, []);

  const upcomingHolidays = (holidays ?? [])
    .map((holiday) => {
      if (!today) return null;
      const holidayDate = parseISO(holiday.date);
      return {
        id: holiday.id,
        name: holiday.name,
        date: holidayDate,
        daysUntil: differenceInDays(holidayDate, today),
      };
    })
    .filter((h) => h && h.daysUntil >= 0) // Today or future
    .sort((a, b) => (a && b ? a.daysUntil - b.daysUntil : 0))
    .slice(0, limit) as Array<{
      id: string;
      name: string;
      date: Date;
      daysUntil: number;
    }>;

  const holidayElements: any = upcomingHolidays.map((holiday) => (
    <div
      key={holiday.id}
      className="flex items-start justify-between gap-3 border-l-2 border-primary pl-3"
    >
      <div className="min-w-0 flex-1">
        <div className="font-medium text-foreground">{holiday.name}</div>
        <div className="text-sm text-muted-foreground">
          {formatDate(holiday.date)}
        </div>
      </div>
      <div className="shrink-0 text-sm font-medium text-primary">
        {holiday.daysUntil === 0
          ? "Today"
          : holiday.daysUntil === 1
            ? "Tomorrow"
            : `in ${holiday.daysUntil} days`}
      </div>
    </div>
  ));

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base md:text-lg">
          <CalendarDays className="h-5 w-5" />
          Upcoming Holidays
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3 animate-pulse">
              <div>
                <div className="mb-1.5 h-4 w-32 rounded bg-muted" />
                <div className="h-3 w-20 rounded bg-muted" />
              </div>
              <div className="h-5 w-16 rounded bg-muted" />
            </div>
            <div className="flex items-start justify-between gap-3 animate-pulse">
              <div>
                <div className="mb-1.5 h-4 w-32 rounded bg-muted" />
                <div className="h-3 w-20 rounded bg-muted" />
              </div>
              <div className="h-5 w-16 rounded bg-muted" />
            </div>
            <div className="flex items-start justify-between gap-3 animate-pulse">
              <div>
                <div className="mb-1.5 h-4 w-32 rounded bg-muted" />
                <div className="h-3 w-20 rounded bg-muted" />
              </div>
              <div className="h-5 w-16 rounded bg-muted" />
            </div>
          </div>
        ) : null}

        {error && !loading ? (
          <div className="text-center">
            <p className="text-sm text-destructive">Failed to load holidays</p>
            <button
              onClick={() => reload()}
              className="mt-2 text-sm font-medium text-primary hover:underline"
            >
              Try again
            </button>
          </div>
        ) : null}

        {!loading && !error && upcomingHolidays.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-4 text-center">
            <CalendarOff className="h-10 w-10 text-muted-foreground" />
            <div>
              <p className="font-medium text-foreground">No upcoming holidays</p>
              <p className="text-sm text-muted-foreground">
                There are no holidays scheduled for the rest of this year.
              </p>
            </div>
          </div>
        ) : null}

        {!loading && !error && upcomingHolidays.length > 0 ? (
          <div className="space-y-3">{holidayElements as any}</div>
        ) : null}
      </CardContent>
    </Card>
  );
}

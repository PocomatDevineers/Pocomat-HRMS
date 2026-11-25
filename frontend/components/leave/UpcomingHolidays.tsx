"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useHolidays } from "@/hooks/useHolidays";
import { CalendarDays, CalendarOff } from "lucide-react";
import { parseISODate, formatDate } from "@/lib/dates";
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
  const currentYear = new Date().getFullYear();
  const { data: holidays, loading, error, refetch } = useHolidays(currentYear);

  // Filter and sort upcoming holidays
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const upcomingHolidays = (holidays ?? [])
    .map((holiday) => {
      const holidayDate = parseISODate(holiday.date);
      return {
        ...holiday,
        date: holidayDate,
        daysUntil: differenceInDays(holidayDate, today),
      };
    })
    .filter((h) => h.daysUntil >= 0) // Today or future
    .sort((a, b) => a.daysUntil - b.daysUntil)
    .slice(0, limit);

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base md:text-lg">
          <CalendarDays className="h-5 w-5" />
          Upcoming Holidays
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Loading skeleton */}
        {loading && (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-start justify-between gap-3 animate-pulse">
                <div>
                  <div className="mb-1.5 h-4 w-32 rounded bg-muted" />
                  <div className="h-3 w-20 rounded bg-muted" />
                </div>
                <div className="h-5 w-16 rounded bg-muted" />
              </div>
            ))}
          </div>
        )}

        {/* Error state */}
        {error && !loading && (
          <div className="text-center">
            <p className="text-sm text-destructive">Failed to load holidays</p>
            <button
              onClick={refetch}
              className="mt-2 text-sm font-medium text-primary hover:underline"
            >
              Try again
            </button>
          </div>
        )}

        {/* Empty state */}
        {!loading && !error && upcomingHolidays.length === 0 && (
          <div className="flex flex-col items-center gap-2 py-4 text-center">
            <CalendarOff className="h-10 w-10 text-muted-foreground" />
            <div>
              <p className="font-medium text-foreground">No upcoming holidays</p>
              <p className="text-sm text-muted-foreground">
                There are no holidays scheduled for the rest of this year.
              </p>
            </div>
          </div>
        )}

        {/* Holiday list */}
        {!loading && !error && upcomingHolidays.length > 0 && (
          <div className="space-y-3">
            {upcomingHolidays.map((holiday) => (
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
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

"use client";

import { useEffect, useState } from "react";
import { differenceInDays } from "date-fns";
import { CalendarDays, CalendarOff } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useHolidays } from "@/hooks/useHolidays";
import { formatDate, parseISO } from "@/lib/dates";

interface UpcomingHolidaysProps {
  limit?: number;
  className?: string;
}

/**
 * Displays the next few upcoming holidays with a countdown.
 * Shows date, name and "in N days" text.
 */
export function UpcomingHolidays({ limit = 5, className = "" }: UpcomingHolidaysProps) {
  const { data: holidays, loading, error, reload } = useHolidays();

  // Set after mount so the server render does not depend on the current time
  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    setToday(now);
  }, []);

  const upcomingHolidays = today
    ? (holidays ?? [])
        .map((holiday) => ({
          id: holiday.id,
          name: holiday.name,
          date: holiday.date,
          daysUntil: differenceInDays(parseISO(holiday.date), today),
        }))
        .filter((holiday) => holiday.daysUntil >= 0) // Today or future
        .sort((a, b) => a.daysUntil - b.daysUntil)
        .slice(0, limit)
    : [];

  const isLoading = Boolean(loading) || !today;
  const hasError = error != null;

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex animate-pulse items-start justify-between gap-3">
              <div>
                <div className="mb-1.5 h-4 w-32 rounded bg-muted" />
                <div className="h-3 w-20 rounded bg-muted" />
              </div>
              <div className="h-5 w-16 rounded bg-muted" />
            </div>
          ))}
        </div>
      );
    }

    if (hasError) {
      return (
        <div className="text-center">
          <p className="text-sm text-destructive">Failed to load holidays</p>
          <button
            type="button"
            onClick={() => reload()}
            className="mt-2 text-sm font-medium text-primary hover:underline"
          >
            Try again
          </button>
        </div>
      );
    }

    if (upcomingHolidays.length === 0) {
      return (
        <div className="flex flex-col items-center gap-2 py-4 text-center">
          <CalendarOff className="h-10 w-10 text-muted-foreground" />
          <div>
            <p className="font-medium text-foreground">No upcoming holidays</p>
            <p className="text-sm text-muted-foreground">There are no holidays scheduled.</p>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        {upcomingHolidays.map((holiday) => (
          <div
            key={holiday.id}
            className="flex items-start justify-between gap-3 border-l-2 border-primary pl-3"
          >
            <div className="min-w-0 flex-1">
              <div className="font-medium text-foreground">{holiday.name}</div>
              <div className="text-sm text-muted-foreground">{formatDate(holiday.date)}</div>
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
    );
  };

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base md:text-lg">
          <CalendarDays className="h-5 w-5" />
          Upcoming Holidays
        </CardTitle>
      </CardHeader>
      <CardContent>{renderContent()}</CardContent>
    </Card>
  );
}
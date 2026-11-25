"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getMonthName } from "@/lib/dates";
import type { LeaveRequest, Holiday } from "@/types/leave";

interface LeaveCalendarProps {
  requests: LeaveRequest[];
  holidays?: Holiday[];
  onRequestClick?: (request: LeaveRequest) => void;
  className?: string;
}

/**
 * Calendar view showing leave requests and holidays.
 * Month navigation with previous/next buttons.
 * Days with leaves are highlighted with status badges.
 * Holidays are marked distinctly.
 * Mobile-friendly with responsive grid.
 */
export function LeaveCalendar({
  requests,
  holidays = [],
  onRequestClick,
  className = "",
}: LeaveCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth(); // 0-indexed

  // Get first day of month and total days
  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);
  const daysInMonth = lastDayOfMonth.getDate();
  const startDayOfWeek = firstDayOfMonth.getDay(); // 0 = Sunday

  // Create calendar grid (including leading/trailing empty days)
  const calendarDays: (number | null)[] = [];
  
  // Leading empty days
  for (let i = 0; i < startDayOfWeek; i++) {
    calendarDays.push(null);
  }
  
  // Days of the month
  for (let day = 1; day <= daysInMonth; day++) {
    calendarDays.push(day);
  }

  // Helper: get requests for a specific day
  const getRequestsForDay = (day: number): LeaveRequest[] => {
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return requests.filter(
      (req) => req.startDate <= dateStr && req.endDate >= dateStr
    );
  };

  // Helper: check if day is a holiday
  const isHoliday = (day: number): Holiday | undefined => {
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return holidays.find((h) => h.date === dateStr);
  };

  // Helper: check if day is today
  const isToday = (day: number): boolean => {
    const today = new Date();
    return (
      today.getFullYear() === year &&
      today.getMonth() === month &&
      today.getDate() === day
    );
  };

  const goToPreviousMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const goToNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  return (
    <div className={className}>
      {/* Header: Month navigation */}
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-foreground">
          {getMonthName(month + 1)} {year}
        </h3>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={goToToday}
            className="hidden sm:flex"
          >
            Today
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={goToPreviousMonth}
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={goToNextMonth}
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Calendar grid */}
      <div className="overflow-x-auto">
        <div className="min-w-[320px]">
          {/* Day headers */}
          <div className="grid grid-cols-7 gap-1 pb-2 text-center text-xs font-medium text-muted-foreground">
            <div>Sun</div>
            <div>Mon</div>
            <div>Tue</div>
            <div>Wed</div>
            <div>Thu</div>
            <div>Fri</div>
            <div>Sat</div>
          </div>

          {/* Calendar days */}
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((day, index) => {
              if (day === null) {
                return <div key={`empty-${index}`} className="aspect-square" />;
              }

              const dayRequests = getRequestsForDay(day);
              const holiday = isHoliday(day);
              const today = isToday(day);

              return (
                <div
                  key={day}
                  className={`
                    relative aspect-square rounded-lg border p-1 transition-colors
                    ${today ? "border-primary bg-primary/5" : "border-border bg-card"}
                    ${holiday ? "bg-amber-50 dark:bg-amber-950/20" : ""}
                    ${dayRequests.length > 0 ? "cursor-pointer hover:bg-muted" : ""}
                  `}
                  onClick={() => {
                    if (dayRequests.length === 1 && onRequestClick) {
                      onRequestClick(dayRequests[0]);
                    }
                  }}
                >
                  {/* Day number */}
                  <div
                    className={`
                      text-xs font-medium
                      ${today ? "text-primary" : "text-foreground"}
                    `}
                  >
                    {day}
                  </div>

                  {/* Holiday indicator */}
                  {holiday && (
                    <div
                      className="mt-0.5 truncate text-[10px] text-amber-700 dark:text-amber-400"
                      title={holiday.name}
                    >
                      {holiday.name}
                    </div>
                  )}

                  {/* Leave indicators (max 2 visible) */}
                  {dayRequests.length > 0 && (
                    <div className="mt-0.5 space-y-0.5">
                      {dayRequests.slice(0, 2).map((req) => (
                        <div
                          key={req.id}
                          className={`h-1 rounded-full ${
                            req.status === "PENDING"
                              ? "bg-amber-500"
                              : req.status === "APPROVED"
                              ? "bg-green-500"
                              : req.status === "REJECTED"
                              ? "bg-red-500"
                              : "bg-gray-400"
                          }`}
                          title={`${req.leaveType.name} - ${req.status}`}
                        />
                      ))}
                      {dayRequests.length > 2 && (
                        <div className="text-[10px] text-muted-foreground">
                          +{dayRequests.length - 2}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap gap-3 text-xs">
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded-full bg-amber-500" />
          <span className="text-muted-foreground">Pending</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded-full bg-green-500" />
          <span className="text-muted-foreground">Approved</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded-full bg-red-500" />
          <span className="text-muted-foreground">Rejected</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded-full bg-gray-400" />
          <span className="text-muted-foreground">Cancelled</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded bg-amber-100 dark:bg-amber-950" />
          <span className="text-muted-foreground">Holiday</span>
        </div>
      </div>
    </div>
  );
}

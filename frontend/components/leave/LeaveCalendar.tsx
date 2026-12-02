"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from "lucide-react";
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
 * Days with leaves are highlighted with intensity colors.
 * Side panel shows selected day details.
 */
export function LeaveCalendar({
  requests,
  holidays = [],
  onRequestClick,
  className = "",
}: LeaveCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth(); // 0-indexed

  // Get first day of month and total days
  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);
  const daysInMonth = lastDayOfMonth.getDate();
  const startDayOfWeek = firstDayOfMonth.getDay(); // 0 = Sunday

  // Create calendar grid
  const calendarDays: (number | null)[] = [];
  
  // Leading empty days
  for (let i = 0; i < startDayOfWeek; i++) {
    calendarDays.push(null);
  }
  
  // Days of the month
  for (let day = 1; day <= daysInMonth; day++) {
    calendarDays.push(day);
  }

  // Pad to complete the grid
  while (calendarDays.length % 7 !== 0) {
    calendarDays.push(null);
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

  // Calculate max leaves for intensity
  const leaveCounts: Record<number, number> = {};
  for (let day = 1; day <= daysInMonth; day++) {
    leaveCounts[day] = getRequestsForDay(day).length;
  }
  const maxCount = Math.max(1, ...Object.values(leaveCounts));

  // Get intensity class based on count
  const getIntensityClass = (count: number): string => {
    if (count === 0) return "bg-muted/40";
    const ratio = count / maxCount;
    if (ratio <= 0.25) return "bg-secondary border border-primary/20";
    if (ratio <= 0.5) return "bg-primary/30 border border-primary/30";
    if (ratio <= 0.75) return "bg-primary/60 border border-primary/50";
    return "bg-primary border border-primary";
  };

  const getTextClass = (count: number): string => {
    const ratio = count / maxCount;
    if (ratio > 0.5) return "text-primary-foreground";
    if (count > 0) return "text-primary";
    return "text-muted-foreground";
  };

  const goToPreviousMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
    setSelectedDay(null);
  };

  const goToNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
    setSelectedDay(null);
  };

  // Today's requests
  const today = new Date();
  const todayDay = today.getFullYear() === year && today.getMonth() === month ? today.getDate() : null;
  const todayRequests = todayDay ? getRequestsForDay(todayDay) : [];

  // Selected day requests
  const selectedRequests = selectedDay ? getRequestsForDay(selectedDay) : [];
  const panelRequests = selectedDay ? selectedRequests : todayRequests;
  const panelLabel = selectedDay
    ? `${getMonthName(month + 1)} ${selectedDay}`
    : todayDay
    ? `Today — ${getMonthName(month + 1)} ${todayDay}`
    : "No date selected";

  // Count days with submissions
  const daysWithLeaves = Object.values(leaveCounts).filter(c => c > 0).length;

  return (
    <div className={`flex flex-col lg:flex-row gap-4 ${className}`}>
      {/* Calendar Section */}
      <div className="flex-1 min-w-0">
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <Button
            variant="outline"
            size="icon"
            onClick={goToPreviousMonth}
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          
          <div className="text-center">
            <p className="text-sm font-bold text-foreground">
              {getMonthName(month + 1)} {year}
            </p>
            <p className="text-xs text-muted-foreground">
              {daysWithLeaves} days with leaves
            </p>
          </div>
          
          <Button
            variant="outline"
            size="icon"
            onClick={goToNextMonth}
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Day headers */}
        <div className="grid grid-cols-7 mb-1">
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
            <div key={i} className="text-center py-1">
              <span className="text-[10px] font-bold text-muted-foreground">{d}</span>
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map((day, index) => {
            if (day === null) {
              return <div key={`empty-${index}`} className="aspect-square" />;
            }

            const count = leaveCounts[day] || 0;
            const holiday = isHoliday(day);
            const today = isToday(day);
            const isSelected = day === selectedDay;

            return (
              <button
                key={day}
                onClick={() => setSelectedDay(isSelected ? null : day)}
                className={`relative flex flex-col items-center justify-center rounded-lg py-1.5 transition-all ${
                  isSelected
                    ? "ring-2 ring-primary ring-offset-1 scale-105"
                    : "hover:scale-105"
                } ${getIntensityClass(count)}`}
              >
                <span
                  className={`text-xs font-semibold leading-tight ${
                    today ? "font-extrabold underline underline-offset-2" : ""
                  } ${getTextClass(count)}`}
                >
                  {day}
                </span>
                {count > 0 && (
                  <span className={`text-[9px] font-bold leading-none mt-0.5 ${getTextClass(count)}`}>
                    {count}
                  </span>
                )}
                {holiday && (
                  <div className="absolute top-0 right-0 w-1 h-1 rounded-full bg-amber-500" />
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex items-center justify-between mt-4 pt-3 border-t border-border">
          <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
            Leave Requests
          </span>
          <div className="flex items-center gap-1">
            <span className="text-[10px] text-muted-foreground mr-1">Low</span>
            {["bg-muted/40", "bg-secondary border border-primary/20", "bg-primary/30", "bg-primary/60", "bg-primary"].map((cls, i) => (
              <div key={i} className={`w-4 h-4 rounded ${cls}`} />
            ))}
            <span className="text-[10px] text-muted-foreground ml-1">High</span>
          </div>
        </div>
      </div>

      {/* Day Detail Sidebar */}
      <div className="lg:w-64 shrink-0">
        <div className="bg-muted/30 border border-border rounded-xl p-3 h-full">
          {/* Header */}
          <div className="flex items-center gap-2 mb-3">
            <div className="w-6 h-6 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <CalendarIcon className="w-3.5 h-3.5 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-foreground truncate">{panelLabel}</p>
              <p className="text-[10px] text-muted-foreground">
                {panelRequests.length} leave{panelRequests.length !== 1 ? "s" : ""}
              </p>
            </div>
          </div>

          {/* Leave list */}
          {panelRequests.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-6 text-muted-foreground gap-1.5">
              <CalendarIcon className="w-7 h-7 opacity-30" />
              <p className="text-[11px] text-center">No leaves</p>
            </div>
          ) : (
            <div className="space-y-2">
              {panelRequests.map((req) => (
                <div
                  key={req.id}
                  className="bg-card border border-border rounded-lg p-2.5 cursor-pointer hover:bg-muted/50 transition-colors"
                  onClick={() => onRequestClick?.(req)}
                >
                  {/* Leave type */}
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-semibold text-foreground truncate">
                      {req.leaveType.name}
                    </span>
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        req.status === "APPROVED"
                          ? "bg-green-500"
                          : req.status === "PENDING"
                          ? "bg-amber-500"
                          : req.status === "REJECTED"
                          ? "bg-red-500"
                          : "bg-gray-400"
                      }`}
                    />
                  </div>
                  {/* Date range */}
                  <p className="text-[10px] text-muted-foreground mb-1">
                    {req.startDate === req.endDate
                      ? req.startDate
                      : `${req.startDate} to ${req.endDate}`}
                  </p>
                  {/* Status */}
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-muted-foreground capitalize">
                      {req.status.toLowerCase()}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      • {req.daysCount} day{req.daysCount !== 1 ? "s" : ""}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

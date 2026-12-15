"use client";

import { useState } from "react";
import { getMonthName } from "@/lib/dates";
import type { LeaveRequest, Holiday } from "@/types/leave";

interface LeaveCalendarProps {
  requests: LeaveRequest[];
  holidays?: Holiday[];
  onRequestClick?: (request: LeaveRequest) => void;
  className?: string;
}

const STATUS_COLOR: Record<string, string> = {
  APPROVED: "bg-primary",
  PENDING:  "bg-orange-400",
  REJECTED: "bg-red-400",
  CANCELLED:"bg-gray-400",
};

export function LeaveCalendar({
  requests,
  holidays = [],
  onRequestClick,
  className = "",
}: LeaveCalendarProps) {
  const now = new Date();
  const [viewYear,  setViewYear]  = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const firstDay    = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  // Map date string → requests that cover that day
  function dateStr(d: number) {
    return `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  function getRequestsForDay(d: number): LeaveRequest[] {
    const ds = dateStr(d);
    return requests.filter((r) => r.startDate <= ds && r.endDate >= ds);
  }

  function isHoliday(d: number): Holiday | undefined {
    return holidays.find((h) => h.date === dateStr(d));
  }

  // Count per day for intensity
  const counts: Record<number, number> = {};
  for (let d = 1; d <= daysInMonth; d++) counts[d] = getRequestsForDay(d).length;
  const maxCount = Math.max(1, ...Object.values(counts));

  function intensityClass(count: number) {
    if (count === 0) return "bg-transparent";
    const r = count / maxCount;
    if (r <= 0.25) return "bg-secondary/60 border border-primary/15";
    if (r <= 0.5)  return "bg-secondary border border-primary/25";
    if (r <= 0.75) return "bg-primary/40 border border-primary/40";
    return "bg-primary/80 border border-primary";
  }

  function textClass(count: number) {
    const r = count / maxCount;
    if (r > 0.6) return "text-white";
    if (count > 0) return "text-primary font-semibold";
    return "text-foreground";
  }

  function prevMonth() {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11); }
    else setViewMonth(m => m - 1);
    setSelectedDay(null);
  }
  function nextMonth() {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0); }
    else setViewMonth(m => m + 1);
    setSelectedDay(null);
  }

  // Build grid cells
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const todayKey  = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
  const isToday   = (d: number) => dateStr(d) === todayKey;
  const daysWithLeaves = Object.values(counts).filter(c => c > 0).length;

  // Panel
  const panelDay = selectedDay ?? (
    now.getFullYear() === viewYear && now.getMonth() === viewMonth ? now.getDate() : null
  );
  const panelRequests = panelDay ? getRequestsForDay(panelDay) : [];
  const panelLabel = selectedDay
    ? `${getMonthName(viewMonth + 1)} ${selectedDay}`
    : panelDay
    ? `Today — ${getMonthName(viewMonth + 1)} ${panelDay}`
    : getMonthName(viewMonth + 1);

  return (
    <div className={`bg-card border border-border rounded-2xl shadow-sm overflow-hidden w-full ${className}`}>
      {/* ── Top bar: List View / Calendar View toggle placeholder ── */}
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-primary flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-primary-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M12 22s-8-4.5-8-11.8A8 8 0 0112 2a8 8 0 018 8.2c0 7.3-8 11.8-8 11.8z"/>
            </svg>
          </div>
          <p className="text-sm font-bold text-foreground">Leave Calendar</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-semibold text-muted-foreground bg-card">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/>
              <rect x="9" y="3" width="6" height="4" rx="1"/>
            </svg>
            List View
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold shadow-sm">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>
            </svg>
            Calendar View
          </span>
        </div>
      </div>

      {/* ── Calendar + Side panel ── */}
      <div className="flex flex-col lg:flex-row gap-6 p-5">

        {/* Calendar grid */}
        <div className="flex-1 min-w-0">

          {/* Month navigation */}
          <div className="flex items-center justify-between mb-5">
            <button
              onClick={prevMonth}
              className="w-7 h-7 rounded-full border border-border flex items-center justify-center text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M15 18l-6-6 6-6"/>
              </svg>
            </button>

            <div className="text-center">
              <p className="text-base font-bold text-foreground">
                {getMonthName(viewMonth + 1)} {viewYear}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {daysWithLeaves} day{daysWithLeaves !== 1 ? "s" : ""} with leaves
              </p>
            </div>

            <button
              onClick={nextMonth}
              className="w-7 h-7 rounded-full border border-border flex items-center justify-center text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M9 18l6-6-6-6"/>
              </svg>
            </button>
          </div>

          {/* Day-of-week headers */}
          <div className="grid grid-cols-7 mb-2">
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
              <div key={i} className="text-center">
                <span className="text-xs font-semibold text-muted-foreground">{d}</span>
              </div>
            ))}
          </div>

          {/* Day cells */}
          <div className="grid grid-cols-7 gap-y-1">
            {cells.map((d, i) => {
              if (d === null) return <div key={`pad-${i}`} className="py-2" />;
              const count      = counts[d] ?? 0;
              const today      = isToday(d);
              const isSelected = d === selectedDay;
              const holiday    = isHoliday(d);

              return (
                <button
                  key={dateStr(d)}
                  onClick={() => setSelectedDay(isSelected ? null : d)}
                  className={`relative flex flex-col items-center justify-center py-2 rounded-lg transition-all mx-0.5 ${
                    isSelected ? "ring-2 ring-primary ring-offset-1" : ""
                  } ${count > 0 ? intensityClass(count) + " cursor-pointer" : "hover:bg-muted/30"}`}
                >
                  <span className={`text-sm leading-none ${
                    today
                      ? "font-extrabold text-primary underline underline-offset-2"
                      : textClass(count)
                  }`}>
                    {d}
                  </span>
                  {/* Holiday dot */}
                  {holiday && (
                    <div className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-amber-500" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex items-center justify-between mt-5 pt-4 border-t border-border">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              Leave Requests
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-muted-foreground">Low</span>
              {[
                "bg-secondary/40 border border-primary/15",
                "bg-secondary border border-primary/25",
                "bg-primary/40 border border-primary/40",
                "bg-primary/70",
                "bg-primary",
              ].map((cls, i) => (
                <div key={i} className={`w-5 h-5 rounded ${cls}`} />
              ))}
              <span className="text-[10px] text-muted-foreground">High</span>
            </div>
          </div>
        </div>

        {/* Day detail panel */}
        <div className="lg:w-52 shrink-0">
          <div className="border border-border rounded-2xl p-4 h-full bg-background/50">

            <div className="flex items-center gap-2 mb-3">
              <div className="w-6 h-6 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <svg className="w-3.5 h-3.5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <rect x="3" y="4" width="18" height="18" rx="2"/>
                  <path d="M16 2v4M8 2v4M3 10h18"/>
                </svg>
              </div>
              <div>
                <p className="text-xs font-bold text-foreground">{panelLabel}</p>
                <p className="text-[10px] text-muted-foreground">
                  {panelRequests.length} leave{panelRequests.length !== 1 ? "s" : ""}
                </p>
              </div>
            </div>

            {panelRequests.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 gap-2 text-muted-foreground">
                <svg className="w-8 h-8 opacity-25" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <rect x="3" y="4" width="18" height="18" rx="2"/>
                  <path d="M16 2v4M8 2v4M3 10h18"/>
                </svg>
                <p className="text-xs">No leaves</p>
              </div>
            ) : (
              <div className="space-y-2">
                {panelRequests.map((req) => (
                  <div
                    key={req.id}
                    className="bg-card border border-border rounded-xl p-2.5 cursor-pointer hover:bg-muted/30 transition-colors"
                    onClick={() => onRequestClick?.(req)}
                  >
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_COLOR[req.status] ?? "bg-gray-400"}`} />
                      <span className="text-[11px] font-semibold text-foreground truncate">
                        {req.leaveType.name}
                      </span>
                    </div>
                    <p className="text-[10px] text-muted-foreground truncate mb-1">
                      {req.startDate === req.endDate
                        ? req.startDate
                        : `${req.startDate} → ${req.endDate}`}
                    </p>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-muted-foreground capitalize">
                        {req.status.toLowerCase()}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        · {req.daysCount}d
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

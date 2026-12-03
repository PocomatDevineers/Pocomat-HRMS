"use client";

import { useCallback, useEffect, useState } from "react";
import { endOfMonth, format, startOfMonth } from "date-fns";
import { Calendar, CheckCircle2, Clock, Loader2 } from "lucide-react";
import { DataPagination } from "@/components/shared/DataPagination";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/pageHeader";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePolicy } from "@/hooks/usePolicy";
import {
  ATTENDANCE_DISPLAY_STATUSES,
  formatAttendanceStatusLabel,
  formatFullDayReference,
  formatWorkedMinutes,
  isFullAttendanceDay,
  shouldShowAttendanceStatus,
  type VisibleAttendanceStatus,
} from "@/lib/attendanceRules";
import { formatTimeInTimezone, getBusinessTodayIso, parseISO } from "@/lib/dates";
import { getErrorMessage } from "@/lib/errorHelpers";
import { formatDayListLabel, formatWorkingHoursLabel } from "@/lib/policy";
import { attendanceService } from "@/services/attendanceService";
import type { AttendanceCorrection, AttendanceDay, AttendanceStatus } from "@/types/attendance";

export default function EmployeeAttendancePage() {
  const { policy, loading: policyLoading } = usePolicy();
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [fullDayFilter, setFullDayFilter] = useState<"all" | "true" | "false">("all");
  const [page, setPage] = useState(1);

  const [days, setDays] = useState<AttendanceDay[]>([]);
  const [count, setCount] = useState(0);
  const [corrections, setCorrections] = useState<AttendanceCorrection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const todayDate = parseISO(getBusinessTodayIso(policy.business_timezone));
    setDateFrom((prev) => prev || format(startOfMonth(todayDate), "yyyy-MM-dd"));
    setDateTo((prev) => prev || format(endOfMonth(todayDate), "yyyy-MM-dd"));
  }, [policy.business_timezone]);

  const load = useCallback(async () => {
    if (!dateFrom || !dateTo) return;
    try {
      setLoading(true);
      setError(null);
      const [attRes, corrRes] = await Promise.all([
        attendanceService.getMyAttendance({
          date_from: dateFrom,
          date_to: dateTo,
          status: statusFilter !== "all" ? (statusFilter as AttendanceStatus) : undefined,
          is_full_day: fullDayFilter === "all" ? undefined : fullDayFilter === "true",
          page,
          page_size: 20,
        }),
        attendanceService.getCorrections({ date_from: dateFrom, date_to: dateTo, page_size: 20 }),
      ]);
      setDays(attRes.results);
      setCount(attRes.count);
      setCorrections(corrRes.results);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, statusFilter, fullDayFilter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const presentCount = days.filter(isFullAttendanceDay).length;
  const absentCount = days.filter((d) => d.status === "absent").length;
  const leaveCount = days.filter((d) => d.status === "on_leave").length;
  const totalMinutes = days.reduce((acc, d) => acc + d.worked_minutes, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Attendance"
        description={
          policyLoading
            ? "View your daily biometric attendance logs, hours worked, and corrections · Loading policy..."
            : `View your daily biometric attendance logs, hours worked, and corrections · Working hours: ${formatWorkingHoursLabel(policy)} (${formatDayListLabel(policy.working_days)})`
        }
      />

      <Card className="p-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="att-from">From</Label>
            <Input
              id="att-from"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="att-to">To</Label>
            <Input
              id="att-to"
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="att-status">Status</Label>
            <select
              id="att-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="all">All Statuses</option>
              {Object.entries(ATTENDANCE_DISPLAY_STATUSES).map(([val, meta]) => (
                <option key={val} value={val}>
                  {meta.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="att-fullday">Full Day</Label>
            <select
              id="att-fullday"
              value={fullDayFilter}
              onChange={(e) => {
                setFullDayFilter(e.target.value as "all" | "true" | "false");
                setPage(1);
              }}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="all">All Days</option>
              <option value="true">Full Day Only</option>
              <option value="false">Under Full Day</option>
            </select>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Present Days (page)</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">{presentCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Absent Days (page)</p>
          <p className="mt-1 text-2xl font-bold text-red-600">{absentCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">On Leave (page)</p>
          <p className="mt-1 text-2xl font-bold text-purple-600">{leaveCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Total Worked (page)</p>
          <p className="mt-1 text-2xl font-bold">{formatWorkedMinutes(totalMinutes)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Full day: {formatFullDayReference(policy.attendance.full_day_minutes)}
          </p>
        </Card>
      </div>

      {loading ? (
        <div className="flex h-48 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : days.length === 0 ? (
        <EmptyState
          icon={Clock}
          message="No attendance records found"
          description="Try selecting a different date range or status filter."
        />
      ) : (
        <>
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-xs font-semibold uppercase text-muted-foreground">
                    <th className="px-4 py-3 text-left">Date</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">First In</th>
                    <th className="px-4 py-3 text-left">Last Out</th>
                    <th className="px-4 py-3 text-left">Worked</th>
                    <th className="px-4 py-3 text-left">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {days.map((day) => {
                    const showStatus = shouldShowAttendanceStatus(day);
                    const badge =
                      showStatus && day.status in ATTENDANCE_DISPLAY_STATUSES
                        ? ATTENDANCE_DISPLAY_STATUSES[day.status as VisibleAttendanceStatus]
                        : null;
                    return (
                      <tr key={day.id} className="hover:bg-muted/20">
                        <td className="px-4 py-3 font-medium">
                          <div className="flex items-center gap-2">
                            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                            {day.date}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {badge ? (
                            <Badge className={badge.className} variant="secondary">
                              {badge.label}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">
                          {formatTimeInTimezone(day.first_in, policy.business_timezone)}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">
                          {formatTimeInTimezone(day.last_out, policy.business_timezone)}
                        </td>
                        <td className="px-4 py-3">{formatWorkedMinutes(day.worked_minutes)}</td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1 capitalize">
                            {day.is_corrected ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                            ) : null}
                            {day.is_corrected ? "Corrected" : day.source}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <DataPagination page={page} pageSize={20} count={count} onPageChange={setPage} />
        </>
      )}

      {corrections.length > 0 ? (
        <Card className="p-5">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Recent Corrections
          </h3>
          <div className="space-y-2">
            {corrections.map((c) => {
              const statusText = c.status_override
                ? formatAttendanceStatusLabel(c.status_override)
                : null;
              const timeParts = [
                c.corrected_first_in
                  ? `In ${formatTimeInTimezone(c.corrected_first_in, policy.business_timezone)}`
                  : null,
                c.corrected_last_out
                  ? `Out ${formatTimeInTimezone(c.corrected_last_out, policy.business_timezone)}`
                  : null,
              ].filter(Boolean);
              return (
                <div
                  key={c.id}
                  className="flex flex-col justify-between gap-2 rounded-lg border p-3 text-sm sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-medium">
                      {c.date}
                      {statusText && statusText !== "—" ? ` → ${statusText}` : ""}
                      {timeParts.length > 0 ? ` (${timeParts.join(", ")})` : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">{c.reason}</p>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    By {c.created_by.first_name} {c.created_by.last_name}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      ) : null}
    </div>
  );
}

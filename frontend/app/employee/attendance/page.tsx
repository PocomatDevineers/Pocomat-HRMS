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
import { getErrorMessage } from "@/lib/errorHelpers";
import { attendanceService } from "@/services/attendanceService";
import type { AttendanceCorrection, AttendanceDay, AttendanceStatus } from "@/types/attendance";

const STATUS_BADGE: Record<AttendanceStatus, { label: string; className: string }> = {
  present: { label: "Present", className: "bg-emerald-100 text-emerald-800" },
  late: { label: "Late", className: "bg-amber-100 text-amber-800" },
  half_day: { label: "Half Day", className: "bg-blue-100 text-blue-800" },
  incomplete: { label: "Incomplete", className: "bg-orange-100 text-orange-800" },
  absent: { label: "Absent", className: "bg-red-100 text-red-800" },
  on_leave: { label: "On Leave", className: "bg-purple-100 text-purple-800" },
  holiday: { label: "Holiday", className: "bg-teal-100 text-teal-800" },
  weekly_off: { label: "Weekly Off", className: "bg-gray-100 text-gray-700" },
};

function formatTime(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatWorked(minutes: number) {
  if (!minutes) return "—";
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hrs}h ${mins}m`;
}

export default function EmployeeAttendancePage() {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);

  const [days, setDays] = useState<AttendanceDay[]>([]);
  const [count, setCount] = useState(0);
  const [corrections, setCorrections] = useState<AttendanceCorrection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const now = new Date();
    setDateFrom(format(startOfMonth(now), "yyyy-MM-dd"));
    setDateTo(format(endOfMonth(now), "yyyy-MM-dd"));
  }, []);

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
  }, [dateFrom, dateTo, statusFilter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const presentCount = days.filter((d) => d.status === "present" || d.status === "late").length;
  const absentCount = days.filter((d) => d.status === "absent").length;
  const leaveCount = days.filter((d) => d.status === "on_leave").length;
  const totalMinutes = days.reduce((acc, d) => acc + d.worked_minutes, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Attendance"
        description="View your daily biometric attendance logs, hours worked, and corrections"
      />

      <Card className="p-4">
        <div className="grid gap-4 sm:grid-cols-3">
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
              {Object.entries(STATUS_BADGE).map(([val, meta]) => (
                <option key={val} value={val}>
                  {meta.label}
                </option>
              ))}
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
          <p className="mt-1 text-2xl font-bold">{formatWorked(totalMinutes)}</p>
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
                    const badge = STATUS_BADGE[day.status] ?? {
                      label: day.status,
                      className: "bg-muted text-foreground",
                    };
                    return (
                      <tr key={day.id} className="hover:bg-muted/20">
                        <td className="px-4 py-3 font-medium">
                          <div className="flex items-center gap-2">
                            <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                            {day.date}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge className={badge.className} variant="secondary">
                            {badge.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">{formatTime(day.first_in)}</td>
                        <td className="px-4 py-3 font-mono text-xs">{formatTime(day.last_out)}</td>
                        <td className="px-4 py-3">{formatWorked(day.worked_minutes)}</td>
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
            {corrections.map((c) => (
              <div
                key={c.id}
                className="flex flex-col justify-between gap-2 rounded-lg border p-3 text-sm sm:flex-row sm:items-center"
              >
                <div>
                  <p className="font-medium">
                    {c.date} {c.status_override ? `→ ${c.status_override}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">{c.reason}</p>
                </div>
                <span className="text-xs text-muted-foreground">
                  By {c.created_by.first_name} {c.created_by.last_name}
                </span>
              </div>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { endOfMonth, format, startOfMonth } from "date-fns";
import {
  CheckCircle2,
  CircleAlert,
  Cpu,
  Edit3,
  Link2,
  Loader2,
  Plus,

  
  RefreshCw,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { DataPagination } from "@/components/shared/DataPagination";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/pageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { usePolicy } from "@/hooks/usePolicy";
import {
  ATTENDANCE_DISPLAY_STATUSES,
  canCorrectAttendanceDay,
  formatAttendanceStatusLabel,
  formatWorkedMinutes,
  getCorrectionWindowBounds,
  shouldShowAttendanceStatus,
} from "@/lib/attendanceRules";
import {
  formatTimeInTimezone,
  getBusinessTodayIso,
  parseISO,
  toBusinessDateTimeIso,
  toTimeInputValueInTimezone,
} from "@/lib/dates";
import { getErrorMessage } from "@/lib/errorHelpers";
import { formatDayListLabel, formatWorkingHoursLabel } from "@/lib/policy";
import { attendanceService } from "@/services/attendanceService";
import { departmentService } from "@/services/departmentService";
import { userService } from "@/services/userService";
import type {
  AttendanceCorrection,
  AttendanceDay,
  AttendanceDevice,
  AttendanceStatus,
  DeviceUserMapping,
  UnmappedPunchGroup,
} from "@/types/attendance";
import type { Department } from "@/types/department";
import type { User } from "@/types/user";

export default function AdminAttendancePage() {
  const currentUser = useCurrentUser();
  const { policy, loading: policyLoading } = usePolicy();
  const isAdmin = currentUser?.role === "admin";

  const [businessToday, setBusinessToday] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [deptId, setDeptId] = useState("");
  const [userId, setUserId] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [fullDayFilter, setFullDayFilter] = useState<"all" | "true" | "false">("all");
  const [page, setPage] = useState(1);

  const [teamDays, setTeamDays] = useState<AttendanceDay[]>([]);
  const [teamCount, setTeamCount] = useState(0);
  const [corrections, setCorrections] = useState<AttendanceCorrection[]>([]);
  const [devices, setDevices] = useState<AttendanceDevice[]>([]);
  const [mappings, setMappings] = useState<DeviceUserMapping[]>([]);
  const [unmapped, setUnmapped] = useState<UnmappedPunchGroup[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [users, setUsers] = useState<User[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Correction modal
  const [corrOpen, setCorrOpen] = useState(false);
  const [corrUserId, setCorrUserId] = useState("");
  const [corrDate, setCorrDate] = useState("");
  const [corrFirstIn, setCorrFirstIn] = useState("");
  const [corrLastOut, setCorrLastOut] = useState("");
  const [corrStatus, setCorrStatus] = useState<string>("");
  const [corrReason, setCorrReason] = useState("");
  const [corrError, setCorrError] = useState<string | null>(null);
  const [corrSaving, setCorrSaving] = useState(false);

  // Recompute modal
  const [recomputeOpen, setRecomputeOpen] = useState(false);
  const [recompFrom, setRecompFrom] = useState("");
  const [recompTo, setRecompTo] = useState("");
  const [recompRunning, setRecompRunning] = useState(false);

  // Device modal
  const [deviceOpen, setDeviceOpen] = useState(false);
  const [devSerial, setDevSerial] = useState("");
  const [devName, setDevName] = useState("");
  const [devLocation, setDevLocation] = useState("");
  const [devSaving, setDevSaving] = useState(false);

  // Mapping modal
  const [mapOpen, setMapOpen] = useState(false);
  const [mapDeviceId, setMapDeviceId] = useState("");
  const [mapPin, setMapPin] = useState("");
  const [mapUserId, setMapUserId] = useState("");
  const [mapSaving, setMapSaving] = useState(false);

  useEffect(() => {
    const todayIso = getBusinessTodayIso(policy.business_timezone);
    const todayDate = parseISO(todayIso);
    const start = format(startOfMonth(todayDate), "yyyy-MM-dd");
    const end = format(endOfMonth(todayDate), "yyyy-MM-dd");
    setBusinessToday(todayIso);
    setDateFrom((prev) => prev || start);
    setDateTo((prev) => prev || end);
    setRecompFrom((prev) => prev || todayIso);
    setRecompTo((prev) => prev || todayIso);
    setCorrDate((prev) => prev || todayIso);
  }, [policy.business_timezone]);

  useEffect(() => {
    departmentService
      .getDepartments({ is_active: true, page_size: 100 })
      .then((res) => setDepartments(res.results))
      .catch(() => {});
    userService
      .getUsers({ page_size: 100 })
      .then((res) => setUsers(res.results))
      .catch(() => {});
  }, []);

  const loadAttendance = useCallback(async () => {
    if (!dateFrom || !dateTo) return;
    try {
      setLoading(true);
      setError(null);
      const [teamRes, corrRes] = await Promise.all([
        attendanceService.getTeamAttendance({
          date_from: dateFrom,
          date_to: dateTo,
          department_id: deptId || undefined,
          user_id: userId || undefined,
          status: statusFilter !== "all" ? (statusFilter as AttendanceStatus) : undefined,
          is_full_day: fullDayFilter === "all" ? undefined : fullDayFilter === "true",
          page,
          page_size: 20,
        }),
        attendanceService.getCorrections({
          user: userId || undefined,
          date_from: dateFrom,
          date_to: dateTo,
          page_size: 50,
        }),
      ]);
      setTeamDays(teamRes.results);
      setTeamCount(teamRes.count);
      setCorrections(corrRes.results);

      if (isAdmin) {
        const [devRes, mapRes, unmRes] = await Promise.all([
          attendanceService.getDevices({ page_size: 100 }),
          attendanceService.getDeviceMappings({ page_size: 100 }),
          attendanceService.getUnmappedPunches({ page_size: 100 }),
        ]);
        setDevices(devRes.results);
        setMappings(mapRes.results);
        setUnmapped(unmRes.results);
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, deptId, userId, statusFilter, fullDayFilter, page, isAdmin]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  function openNewCorrection() {
    setCorrUserId("");
    setCorrDate(businessToday || getBusinessTodayIso(policy.business_timezone));
    setCorrFirstIn("");
    setCorrLastOut("");
    setCorrStatus("");
    setCorrReason("");
    setCorrError(null);
    setCorrOpen(true);
  }

  async function handleSaveCorrection(e: React.FormEvent) {
    e.preventDefault();
    if (!corrUserId || !corrDate) {
      setCorrError("Please select an employee and date.");
      return;
    }
    setCorrSaving(true);
    setCorrError(null);
    try {
      await attendanceService.createCorrection({
        user_id: corrUserId,
        date: corrDate,
        corrected_first_in: corrFirstIn
          ? toBusinessDateTimeIso(corrDate, corrFirstIn, policy.business_timezone)
          : null,
        corrected_last_out: corrLastOut
          ? toBusinessDateTimeIso(corrDate, corrLastOut, policy.business_timezone)
          : null,
        status_override: corrStatus ? (corrStatus as AttendanceStatus) : null,
        reason: corrReason.trim(),
      });
      toast.success("Attendance correction recorded");
      setCorrOpen(false);
      setCorrFirstIn("");
      setCorrLastOut("");
      setCorrStatus("");
      setCorrReason("");
      await loadAttendance();
    } catch (err) {
      const msg = getErrorMessage(err);
      setCorrError(msg);
      toast.error(msg);
    } finally {
      setCorrSaving(false);
    }
  }

  async function handleRecompute(e: React.FormEvent) {
    e.preventDefault();
    if (!recompFrom || !recompTo) return;
    setRecompRunning(true);
    try {
      const res = await attendanceService.recomputeAttendance({
        date_from: recompFrom,
        date_to: recompTo,
      });
      toast.success(
        `Recomputed: ${res.created} created, ${res.updated} updated, ${res.deleted} deleted`,
      );
      setRecomputeOpen(false);
      await loadAttendance();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setRecompRunning(false);
    }
  }

  async function handleCreateDevice(e: React.FormEvent) {
    e.preventDefault();
    setDevSaving(true);
    try {
      await attendanceService.createDevice({
        serial_number: devSerial.trim(),
        name: devName.trim(),
        location: devLocation.trim(),
      });
      toast.success("Device registered");
      setDeviceOpen(false);
      setDevSerial("");
      setDevName("");
      setDevLocation("");
      await loadAttendance();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDevSaving(false);
    }
  }

  async function handleCreateMapping(e: React.FormEvent) {
    e.preventDefault();
    setMapSaving(true);
    try {
      await attendanceService.createDeviceMapping({
        device_id: mapDeviceId,
        pin: mapPin.trim(),
        user_id: mapUserId,
      });
      toast.success("PIN mapped to user");
      setMapOpen(false);
      setMapPin("");
      setMapUserId("");
      await loadAttendance();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setMapSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Attendance"
        description={
          policyLoading
            ? "Monitor attendance records, corrections, and biometric device mappings · Loading policy..."
            : `Monitor attendance records, corrections, and biometric device mappings · Working hours: ${formatWorkingHoursLabel(policy)} (${formatDayListLabel(policy.working_days)})`
        }
        actions={
          isAdmin ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => setRecomputeOpen(true)}>
                <RefreshCw className="mr-1.5 h-4 w-4" />
                Recompute
              </Button>
              <Button size="sm" onClick={openNewCorrection}>
                <Edit3 className="mr-1.5 h-4 w-4" />
                New Correction
              </Button>
            </div>
          ) : null
        }
      />

      <Card className="p-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="space-y-1">
            <Label htmlFor="t-from">From</Label>
            <Input
              id="t-from"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="t-to">To</Label>
            <Input
              id="t-to"
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="t-dept">Department</Label>
            <select
              id="t-dept"
              value={deptId}
              onChange={(e) => {
                setDeptId(e.target.value);
                setPage(1);
              }}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="t-user">Employee</Label>
            <select
              id="t-user"
              value={userId}
              onChange={(e) => {
                setUserId(e.target.value);
                setPage(1);
              }}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">All Employees</option>
              {users.map((u) => {
                const name = [u.profile?.first_name, u.profile?.last_name]
                  .filter(Boolean)
                  .join(" ")
                  .trim();
                return (
                  <option key={u.id} value={u.id}>
                    {name || u.email} ({u.employee_id})
                  </option>
                );
              })}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="t-status">Status</Label>
            <select
              id="t-status"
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
          <div className="space-y-1">
            <Label htmlFor="t-fullday">Full Day</Label>
            <select
              id="t-fullday"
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

      <Tabs defaultValue="team" className="space-y-4">
        <TabsList>
          <TabsTrigger value="team">Team Attendance</TabsTrigger>
          <TabsTrigger value="corrections">Corrections ({corrections.length})</TabsTrigger>
          {isAdmin ? (
            <TabsTrigger value="devices">Devices &amp; Mappings ({devices.length})</TabsTrigger>
          ) : null}
        </TabsList>

        <TabsContent value="team" className="space-y-4">
          {loading ? (
            <div className="flex h-48 items-center justify-center">
              <Loader2 className="h-7 w-7 animate-spin text-primary" />
            </div>
          ) : error ? (
            <ErrorState message={error} onRetry={loadAttendance} />
          ) : teamDays.length === 0 ? (
            <EmptyState
              icon={Users}
              message="No team attendance records"
              description="Adjust your filters or date range."
            />
          ) : (
            <>
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/40 text-xs font-semibold uppercase text-muted-foreground">
                        <th className="px-4 py-3 text-left">Employee</th>
                        <th className="px-4 py-3 text-left">Date</th>
                        <th className="px-4 py-3 text-left">Status</th>
                        <th className="px-4 py-3 text-left">First In</th>
                        <th className="px-4 py-3 text-left">Last Out</th>
                        <th className="px-4 py-3 text-left">Worked</th>
                        {isAdmin ? <th className="px-4 py-3 text-right">Action</th> : null}
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {teamDays.map((day) => {
                        const showStatus = shouldShowAttendanceStatus(day);
                        const badge =
                          showStatus && day.status in ATTENDANCE_DISPLAY_STATUSES
                            ? ATTENDANCE_DISPLAY_STATUSES[
                                day.status as keyof typeof ATTENDANCE_DISPLAY_STATUSES
                              ]
                            : null;
                        const name =
                          [day.user.first_name, day.user.last_name].filter(Boolean).join(" ") ||
                          day.user.email;
                        const canCorrect = canCorrectAttendanceDay(
                          day,
                          currentUser,
                          businessToday,
                          policy.attendance.correction_window_days,
                        );
                        return (
                          <tr key={day.id} className="hover:bg-muted/20">
                            <td className="px-4 py-3">
                              <p className="font-medium">{name}</p>
                              <p className="font-mono text-xs text-muted-foreground">
                                {day.user.employee_id}
                              </p>
                            </td>
                            <td className="px-4 py-3">{day.date}</td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1.5">
                                {badge ? (
                                  <Badge className={badge.className} variant="secondary">
                                    {badge.label}
                                  </Badge>
                                ) : (
                                  <span className="text-muted-foreground">—</span>
                                )}
                                {day.is_corrected ? (
                                  <CheckCircle2
                                    className="h-3.5 w-3.5 text-primary"
                                    aria-label="Corrected"
                                  />
                                ) : null}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs">
                              {formatTimeInTimezone(day.first_in, policy.business_timezone)}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs">
                              {formatTimeInTimezone(day.last_out, policy.business_timezone)}
                            </td>
                            <td className="px-4 py-3">{formatWorkedMinutes(day.worked_minutes)}</td>
                            {isAdmin ? (
                              <td className="px-4 py-3 text-right">
                                {canCorrect ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setCorrUserId(day.user.id);
                                      setCorrDate(day.date);
                                      setCorrFirstIn(
                                        toTimeInputValueInTimezone(
                                          day.first_in,
                                          policy.business_timezone,
                                        ),
                                      );
                                      setCorrLastOut(
                                        toTimeInputValueInTimezone(
                                          day.last_out,
                                          policy.business_timezone,
                                        ),
                                      );
                                      setCorrStatus(showStatus ? day.status : "");
                                      setCorrReason("");
                                      setCorrError(null);
                                      setCorrOpen(true);
                                    }}
                                  >
                                    Correct
                                  </Button>
                                ) : null}
                              </td>
                            ) : null}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
              <DataPagination page={page} pageSize={20} count={teamCount} onPageChange={setPage} />
            </>
          )}
        </TabsContent>

        <TabsContent value="corrections">
          <Card className="p-5">
            {corrections.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No corrections recorded in this range.
              </p>
            ) : (
              <div className="space-y-3">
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
                          {c.user.first_name} {c.user.last_name} ({c.user.employee_id}) — {c.date}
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
            )}
          </Card>
        </TabsContent>

        {isAdmin ? (
          <TabsContent value="devices" className="space-y-6">
            <Card className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-primary" />
                  <h3 className="font-semibold">Biometric Devices</h3>
                </div>
                <Button size="sm" onClick={() => setDeviceOpen(true)}>
                  <Plus className="mr-1.5 h-4 w-4" />
                  Add Device
                </Button>
              </div>
              {devices.length === 0 ? (
                <p className="text-sm text-muted-foreground">No devices registered.</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {devices.map((d) => (
                    <div key={d.id} className="rounded-lg border p-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{d.name}</span>
                        <Badge variant={d.is_active ? "default" : "secondary"}>
                          {d.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                      <p className="font-mono text-xs text-muted-foreground">SN: {d.serial_number}</p>
                      <p className="text-xs text-muted-foreground">
                        {d.location || "No location"} · {d.timezone}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-primary" />
                  <h3 className="font-semibold">Device PIN Mappings</h3>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setMapDeviceId(devices[0]?.id ?? "");
                    setMapPin("");
                    setMapOpen(true);
                  }}
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  Add Mapping
                </Button>
              </div>
              {mappings.length === 0 ? (
                <p className="text-sm text-muted-foreground">No PIN mappings configured.</p>
              ) : (
                <div className="space-y-2">
                  {mappings.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between rounded-lg border p-3 text-sm"
                    >
                      <div>
                        <p className="font-medium">
                          {m.user.first_name} {m.user.last_name} ({m.user.employee_id})
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          Device {m.device_serial} · PIN {m.pin} · From {m.start_date}
                          {m.end_date ? ` to ${m.end_date}` : ""}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {unmapped.length > 0 ? (
              <Card className="p-5">
                <h3 className="mb-3 font-semibold">Unmapped Punches</h3>
                <div className="space-y-2">
                  {unmapped.map((g) => (
                    <div
                      key={`${g.device_id}-${g.pin}`}
                      className="flex items-center justify-between rounded-lg border p-3 text-sm"
                    >
                      <div>
                        <p className="font-medium">
                          {g.device_name} ({g.device_serial}) — PIN{" "}
                          <span className="font-mono">{g.pin}</span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {g.punch_count} punch(es) · Last seen{" "}
                          {new Date(g.last_seen_at).toLocaleString()}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setMapDeviceId(g.device_id);
                          setMapPin(g.pin);
                          setMapOpen(true);
                        }}
                      >
                        Map User
                      </Button>
                    </div>
                  ))}
                </div>
              </Card>
            ) : null}
          </TabsContent>
        ) : null}
      </Tabs>

      {/* Correction Dialog */}
      <Dialog
        open={corrOpen}
        onOpenChange={(open) => {
          setCorrOpen(open);
          if (!open) setCorrError(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Attendance Correction</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveCorrection} noValidate className="space-y-4">
            {corrError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
              >
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{corrError}</span>
              </div>
            ) : null}
            <div className="space-y-1">
              <Label>Employee</Label>
              <select
                value={corrUserId}
                onChange={(e) => {
                  setCorrUserId(e.target.value);
                  setCorrError(null);
                }}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Select employee...</option>
                {users
                  .filter((u) => u.id !== currentUser?.id)
                  .map((u) => {
                    const name = [u.profile?.first_name, u.profile?.last_name]
                      .filter(Boolean)
                      .join(" ")
                      .trim();
                    return (
                      <option key={u.id} value={u.id}>
                        {name || u.email} ({u.employee_id})
                      </option>
                    );
                  })}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Date</Label>
              <Input
                type="date"
                value={corrDate}
                onChange={(e) => {
                  setCorrDate(e.target.value);
                  setCorrError(null);
                }}
              />
              {businessToday ? (
                <p className="text-xs text-muted-foreground">
                  Corrections are allowed within {policy.attendance.correction_window_days} days (
                  {
                    getCorrectionWindowBounds(
                      businessToday,
                      policy.attendance.correction_window_days,
                    ).min
                  }{" "}
                  to{" "}
                  {
                    getCorrectionWindowBounds(
                      businessToday,
                      policy.attendance.correction_window_days,
                    ).max
                  }
                  ).
                </p>
              ) : null}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="corr-first-in">First In (optional)</Label>
                <Input
                  id="corr-first-in"
                  type="time"
                  value={corrFirstIn}
                  onChange={(e) => {
                    setCorrFirstIn(e.target.value);
                    setCorrError(null);
                  }}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="corr-last-out">Last Out (optional)</Label>
                <Input
                  id="corr-last-out"
                  type="time"
                  value={corrLastOut}
                  onChange={(e) => {
                    setCorrLastOut(e.target.value);
                    setCorrError(null);
                  }}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Status Override (optional)</Label>
              <select
                value={corrStatus}
                onChange={(e) => {
                  setCorrStatus(e.target.value);
                  setCorrError(null);
                }}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Recompute from punches</option>
                {Object.entries(ATTENDANCE_DISPLAY_STATUSES).map(([val, meta]) => (
                  <option key={val} value={val}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Reason (required)</Label>
              <Textarea
                rows={3}
                value={corrReason}
                onChange={(e) => {
                  setCorrReason(e.target.value);
                  setCorrError(null);
                }}
                placeholder="Reason for manual attendance correction..."
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCorrOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={corrSaving}>
                {corrSaving ? "Saving..." : "Save Correction"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Recompute Dialog */}
      <Dialog open={recomputeOpen} onOpenChange={setRecomputeOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Recompute Attendance</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRecompute} className="space-y-4">
            <div className="space-y-1">
              <Label>From Date</Label>
              <Input
                type="date"
                required
                value={recompFrom}
                onChange={(e) => setRecompFrom(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>To Date</Label>
              <Input
                type="date"
                required
                value={recompTo}
                onChange={(e) => setRecompTo(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRecomputeOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={recompRunning}>
                {recompRunning ? "Recomputing..." : "Run Recompute"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Device Dialog */}
      <Dialog open={deviceOpen} onOpenChange={setDeviceOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Register Biometric Device</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateDevice} className="space-y-4">
            <div className="space-y-1">
              <Label>Serial Number</Label>
              <Input
                required
                value={devSerial}
                onChange={(e) => setDevSerial(e.target.value)}
                placeholder="e.g. ZKT-001"
              />
            </div>
            <div className="space-y-1">
              <Label>Device Name</Label>
              <Input
                required
                value={devName}
                onChange={(e) => setDevName(e.target.value)}
                placeholder="e.g. Main Entrance"
              />
            </div>
            <div className="space-y-1">
              <Label>Location</Label>
              <Input
                value={devLocation}
                onChange={(e) => setDevLocation(e.target.value)}
                placeholder="Kathmandu HQ"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDeviceOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={devSaving}>
                {devSaving ? "Saving..." : "Register"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Mapping Dialog */}
      <Dialog open={mapOpen} onOpenChange={setMapOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Map Device PIN to User</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateMapping} className="space-y-4">
            <div className="space-y-1">
              <Label>Device</Label>
              <select
                required
                value={mapDeviceId}
                onChange={(e) => setMapDeviceId(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Select device...</option>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.serial_number})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Device PIN</Label>
              <Input
                required
                value={mapPin}
                onChange={(e) => setMapPin(e.target.value)}
                placeholder="e.g. 104"
              />
            </div>
            <div className="space-y-1">
              <Label>Employee</Label>
              <select
                required
                value={mapUserId}
                onChange={(e) => setMapUserId(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Select employee...</option>
                {users.map((u) => {
                  const name = [u.profile?.first_name, u.profile?.last_name]
                    .filter(Boolean)
                    .join(" ")
                    .trim();
                  return (
                    <option key={u.id} value={u.id}>
                      {name || u.email} ({u.employee_id})
                    </option>
                  );
                })}
              </select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setMapOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={mapSaving}>
                {mapSaving ? "Saving..." : "Save Mapping"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

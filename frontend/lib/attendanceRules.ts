import { diffCalendarDays, getBusinessTodayIso, shiftIsoDate } from "@/lib/dates";
import { POLICY } from "@/lib/policy";
import type { AttendanceDay, AttendanceStatus } from "@/types/attendance";
import type { SessionUser } from "@/types/auth";

export type VisibleAttendanceStatus = Exclude<AttendanceStatus, "half_day">;

export const ATTENDANCE_DISPLAY_STATUSES: Record<
  VisibleAttendanceStatus,
  { label: string; className: string }
> = {
  present: { label: "Present", className: "bg-emerald-100 text-emerald-800" },
  late: { label: "Late", className: "bg-amber-100 text-amber-800" },
  incomplete: { label: "Incomplete", className: "bg-orange-100 text-orange-800" },
  absent: { label: "Absent", className: "bg-red-100 text-red-800" },
  on_leave: { label: "On Leave", className: "bg-purple-100 text-purple-800" },
  holiday: { label: "Holiday", className: "bg-teal-100 text-teal-800" },
  weekly_off: { label: "Weekly Off", className: "bg-gray-100 text-gray-700" },
};

/**
 * Policy: No half-day attendance status for now; 5 worked hours counts as a full day.
 * If a day has under 5 worked hours, show NO status label — only total worked time.
 */
export function shouldShowAttendanceStatus(day: AttendanceDay): boolean {
  if (!POLICY.attendance.enableHalfDayStatus && day.status === "half_day") {
    return false;
  }
  if (
    (day.status === "present" || day.status === "late") &&
    day.worked_minutes < POLICY.workingHours.fullDayMinutes &&
    (day.worked_minutes > 0 || !day.is_corrected)
  ) {
    return false;
  }
  return true;
}

/** Whether an attendance day qualifies as a full present day under policy. */
export function isFullAttendanceDay(day: AttendanceDay): boolean {
  return (
    (day.status === "present" || day.status === "late") &&
    (day.worked_minutes >= POLICY.workingHours.fullDayMinutes ||
      (day.is_corrected && day.worked_minutes === 0))
  );
}

/** Human-readable label for an attendance status (or "—" if hidden/disabled). */
export function formatAttendanceStatusLabel(
  status: AttendanceStatus | null | undefined,
): string {
  if (!status) return "—";
  if (!POLICY.attendance.enableHalfDayStatus && status === "half_day") {
    return "—";
  }
  const meta = ATTENDANCE_DISPLAY_STATUSES[status as VisibleAttendanceStatus];
  return meta ? meta.label : status;
}

/** Format worked minutes as "Xh Ym" or "—" when zero. */
export function formatWorkedMinutes(minutes: number): string {
  if (!minutes || minutes <= 0) return "—";
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

/** Format full-day threshold from policy (e.g. "5h 00m"). */
export function formatFullDayReference(): string {
  const hrs = Math.floor(POLICY.workingHours.fullDayMinutes / 60);
  const mins = POLICY.workingHours.fullDayMinutes % 60;
  return `${hrs}h ${String(mins).padStart(2, "0")}m`;
}

/** Whether a date (YYYY-MM-DD) falls inside the Admin attendance correction window. */
export function isWithinCorrectionWindow(
  dateIso: string,
  todayIso: string = getBusinessTodayIso(),
): boolean {
  const age = diffCalendarDays(todayIso, dateIso);
  return age >= 0 && age <= POLICY.attendance.correctionWindowDays;
}

/** Inclusive [min, max] YYYY-MM-DD bounds for the correction window in business timezone. */
export function getCorrectionWindowBounds(todayIso: string = getBusinessTodayIso()): {
  min: string;
  max: string;
} {
  return {
    min: shiftIsoDate(todayIso, -POLICY.attendance.correctionWindowDays),
    max: todayIso,
  };
}

/** UI hint for showing the row-level "Correct" action (Admin only, non-self, within 3 days). */
export function canCorrectAttendanceDay(
  day: AttendanceDay,
  currentUser: SessionUser | null | undefined,
  todayIso: string = getBusinessTodayIso(),
): boolean {
  return (
    currentUser?.role === "admin" &&
    day.user.id !== currentUser.id &&
    isWithinCorrectionWindow(day.date, todayIso)
  );
}

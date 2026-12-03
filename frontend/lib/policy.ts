import type { CompanyPolicy } from "@/types/policy";

/**
 * Safe fallback defaults matching backend defaults while `GET /api/v1/policy` loads
 * or if the request fails. Runtime rule values come from the backend policy endpoint.
 */
export const DEFAULT_POLICY: CompanyPolicy = {
  business_timezone: "Asia/Kathmandu",
  working_days: ["monday", "tuesday", "wednesday", "thursday", "friday"],
  working_day_numbers: [0, 1, 2, 3, 4],
  weekly_off_days: ["saturday", "sunday"],
  weekly_off_day_numbers: [5, 6],
  attendance: {
    work_start_time: "10:00",
    work_end_time: "15:00",
    full_day_minutes: 300,
    correction_window_days: 3,
    tracked_roles: ["admin", "employee", "intern", "student"],
  },
  leave: {
    monthly_allowance_by_type: [
      {
        code: "CAS",
        name: "Casual",
        monthly_allowance: "1.0",
        carries_over: true,
        carry_over_max_days: "1.0",
      },
      {
        code: "PER",
        name: "Personal",
        monthly_allowance: "1.0",
        carries_over: false,
        carry_over_max_days: "0.0",
      },
      {
        code: "PRD",
        name: "Period",
        monthly_allowance: "1.0",
        carries_over: false,
        carry_over_max_days: "0.0",
      },
    ],
    casual_carry_over: {
      carries_over: true,
      max_days: "1.0",
    },
    revert_window_hours: 24,
    reason_min_length: 10,
    proof_required_categories: ["sick", "travel"],
    travel_proof_window_days: 0,
  },
  daily_reports: {
    edit_cutoff_days: 1,
    backfill_window_days: 1,
  },
};

/**
 * Frontend-only presentation and file-upload constraints not returned by `GET /api/v1/policy`.
 */
export const CLIENT_POLICY = {
  attendance: {
    enableHalfDayStatus: false,
  },
  leave: {
    reasonMaxLength: 1000,
    documentMaxFiles: 5,
    documentMaxBytes: 5 * 1024 * 1024,
    acceptedDocumentExtensions: ".pdf,.jpg,.jpeg,.png",
    acceptedDocumentMimeTypes: ["application/pdf", "image/jpeg", "image/png"] as const,
  },
  dailyReport: {
    deadlineLabel: "midnight (12:00 AM)",
    maxContentLength: 2000,
  },
} as const;

const WEEKDAY_ORDER = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

function capitalizeWord(word: string): string {
  return word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : "";
}

/** Convert 24-hour "HH:mm" string to 12-hour label (e.g. "15:00" -> "3:00 PM"). */
export function formatTime12Hour(hhmm: string): string {
  const [rawH, rawM] = hhmm.split(":");
  const hour = Number(rawH);
  const minute = Number(rawM);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return hhmm;
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${period}`;
}

/** Format working hours window from active policy (e.g. "10:00 AM – 3:00 PM"). */
export function formatWorkingHoursLabel(policy: CompanyPolicy = DEFAULT_POLICY): string {
  return `${formatTime12Hour(policy.attendance.work_start_time)} – ${formatTime12Hour(
    policy.attendance.work_end_time,
  )}`;
}

/** Format a list of lowercase weekday names (e.g. "Monday to Friday" or "Saturday & Sunday"). */
export function formatDayListLabel(days: string[]): string {
  if (!days || days.length === 0) return "—";
  const normalized = days.map((d) => d.trim().toLowerCase()).filter(Boolean);
  if (normalized.length === 1) return capitalizeWord(normalized[0]);
  if (normalized.length === 2) {
    return `${capitalizeWord(normalized[0])} & ${capitalizeWord(normalized[1])}`;
  }

  const indices = normalized.map((d) => WEEKDAY_ORDER.indexOf(d as (typeof WEEKDAY_ORDER)[number]));
  const isContiguous =
    indices.every((idx) => idx >= 0) &&
    indices.every((idx, i) => i === 0 || idx === indices[i - 1] + 1);

  if (isContiguous && normalized.length >= 3) {
    return `${capitalizeWord(normalized[0])} to ${capitalizeWord(normalized[normalized.length - 1])}`;
  }

  return normalized.map(capitalizeWord).join(", ");
}

/** Format full-day threshold in minutes (e.g. 300 -> "5h 00m"). */
export function formatFullDayDuration(fullDayMinutes: number): string {
  const safe = Math.max(0, Math.floor(fullDayMinutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${hrs}h ${String(mins).padStart(2, "0")}m`;
}

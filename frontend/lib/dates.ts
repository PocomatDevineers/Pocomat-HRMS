import { format, parseISO as dateFnsParseISO } from "date-fns";
import { DEFAULT_POLICY } from "@/lib/policy";

/**
 * Parse a yyyy-MM-dd string to a Date object.
 * NEVER use `new Date("yyyy-MM-dd")` directly — it causes timezone shifts.
 */
export function parseISO(dateString: string): Date {
  return dateFnsParseISO(dateString);
}

/**
 * Format a yyyy-MM-dd string or Date to a human-readable format.
 * @param date - yyyy-MM-dd string or Date object
 * @param formatStr - date-fns format string (default: "MMM d, yyyy")
 */
export function formatDate(date: string | Date, formatStr = "MMM d, yyyy"): string {
  const d = typeof date === "string" ? parseISO(date) : date;
  return format(d, formatStr);
}

/**
 * Format a date range from two yyyy-MM-dd strings or Date objects.
 * @param start - Start date
 * @param end - End date
 * @param sameDayFormat - Format when start === end (default: "MMM d, yyyy")
 */
export function formatRange(
  start: string | Date,
  end: string | Date,
  sameDayFormat = "MMM d, yyyy",
): string {
  const startDate = typeof start === "string" ? parseISO(start) : start;
  const endDate = typeof end === "string" ? parseISO(end) : end;

  if (format(startDate, "yyyy-MM-dd") === format(endDate, "yyyy-MM-dd")) {
    return format(startDate, sameDayFormat);
  }

  const startMonth = format(startDate, "MMM");
  const endMonth = format(endDate, "MMM");
  const startYear = format(startDate, "yyyy");
  const endYear = format(endDate, "yyyy");

  // Same month and year: "Jan 5 – 10, 2024"
  if (startMonth === endMonth && startYear === endYear) {
    return `${format(startDate, "MMM d")} – ${format(endDate, "d, yyyy")}`;
  }

  // Same year, different month: "Jan 28 – Feb 3, 2024"
  if (startYear === endYear) {
    return `${format(startDate, "MMM d")} – ${format(endDate, "MMM d, yyyy")}`;
  }

  // Different year: "Dec 28, 2023 – Jan 5, 2024"
  return `${format(startDate, "MMM d, yyyy")} – ${format(endDate, "MMM d, yyyy")}`;
}

/**
 * Convert a Date object to a yyyy-MM-dd string for backend submission.
 */
export function toIsoDate(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

function getDatePartsInTimezone(
  date: Date,
  timeZone: string,
): { year: string; month: string; day: string; hour: string; minute: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const lookup = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";

  return {
    year: lookup("year"),
    month: lookup("month"),
    day: lookup("day"),
    hour: lookup("hour"),
    minute: lookup("minute"),
  };
}

/** Current YYYY-MM-DD date in the configured business timezone. */
export function getBusinessTodayIso(
  timeZone: string = DEFAULT_POLICY.business_timezone,
  now: Date = new Date(),
): string {
  const { year, month, day } = getDatePartsInTimezone(now, timeZone);
  return `${year}-${month}-${day}`;
}

/** Current YYYY-MM month in the configured business timezone. */
export function getBusinessMonthIso(
  timeZone: string = DEFAULT_POLICY.business_timezone,
  now: Date = new Date(),
): string {
  const { year, month } = getDatePartsInTimezone(now, timeZone);
  return `${year}-${month}`;
}

/** Format an ISO datetime string in the configured business timezone (or "—" when absent). */
export function formatTimeInTimezone(
  iso: string | null | undefined,
  timeZone: string = DEFAULT_POLICY.business_timezone,
): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

/** Format an ISO datetime string with date and time in the configured business timezone. */
export function formatDateTimeInTimezone(
  iso: string | null | undefined,
  timeZone: string = DEFAULT_POLICY.business_timezone,
): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "—";
  const datePart = new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
  const timePart = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(parsed);
  return `${datePart} at ${timePart}`;
}

/** Convert an ISO datetime string to an HH:mm 24-hour string in the business timezone for <input type="time">. */
export function toTimeInputValueInTimezone(
  iso: string | null | undefined,
  timeZone: string = DEFAULT_POLICY.business_timezone,
): string {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  const { hour, minute } = getDatePartsInTimezone(parsed, timeZone);
  return `${hour}:${minute}`;
}

/** Resolve numeric UTC offset (e.g. "+05:45") for an IANA timezone name. */
export function getTimezoneOffsetString(
  timeZone: string = DEFAULT_POLICY.business_timezone,
  refDate: Date = new Date(),
): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "longOffset",
    }).formatToParts(refDate);
    const tzName = parts.find((p) => p.type === "timeZoneName")?.value ?? "";
    if (tzName === "GMT" || tzName === "UTC") return "+00:00";
    const match = tzName.match(/([+-]\d{2}:\d{2})/);
    if (match) return match[1];
  } catch {
    /* fallback below */
  }
  return "+05:45";
}

/** Combine a YYYY-MM-DD date and HH:mm time into an ISO datetime string in the business timezone. */
export function toBusinessDateTimeIso(
  dateIso: string,
  timeHHmm: string,
  timeZone: string = DEFAULT_POLICY.business_timezone,
): string {
  const ref = dateIso ? new Date(`${dateIso}T12:00:00Z`) : new Date();
  const offset = getTimezoneOffsetString(timeZone, Number.isNaN(ref.getTime()) ? new Date() : ref);
  return `${dateIso}T${timeHHmm}:00${offset}`;
}

function isoDateToUtcMs(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

/** Calendar day difference (laterIso - earlierIso) between two YYYY-MM-DD strings. */
export function diffCalendarDays(laterIso: string, earlierIso: string): number {
  return Math.round((isoDateToUtcMs(laterIso) - isoDateToUtcMs(earlierIso)) / 86400000);
}

/** Add/subtract integer days from a YYYY-MM-DD string using UTC calendar arithmetic. */
export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const shifted = new Date(isoDateToUtcMs(isoDate) + deltaDays * 86400000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Get the current calendar year in the business timezone (matches backend `start_date__year` filter).
 */
export function getCurrentLeaveYear(): number {
  return Number(getBusinessTodayIso().slice(0, 4));
}

/**
 * Get a list of recent leave years for filters (current + past 2).
 */
export function getLeaveYears(): number[] {
  const current = getCurrentLeaveYear();
  return [current, current - 1, current - 2];
}

/**
 * Get month name from month number (1-12).
 */
export function getMonthName(month: number): string {
  const date = new Date(2024, month - 1, 1); // month is 1-indexed
  return format(date, "MMMM");
}

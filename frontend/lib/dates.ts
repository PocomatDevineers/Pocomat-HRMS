import { format, parseISO as dateFnsParseISO } from "date-fns";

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
 * @param rangeFormat - Format when different (default: "MMM d – d, yyyy" or "MMM d – MMM d, yyyy")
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

/**
 * Get the current leave year (backend uses Apr 1 – Mar 31).
 * If before April 1, return previous year; otherwise current year.
 */
export function getCurrentLeaveYear(): number {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-indexed: 0 = Jan, 3 = Apr
  return month < 3 ? year - 1 : year; // Before April = previous year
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

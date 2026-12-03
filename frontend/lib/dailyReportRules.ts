import { diffCalendarDays, getBusinessTodayIso, shiftIsoDate } from "@/lib/dates";
import { POLICY } from "@/lib/policy";
import type { DailyReport } from "@/types/dailyReport";

/** Whether a report date is within the editable window (same day and day after in business timezone). */
export function isWithinReportEditWindow(
  reportDateIso: string,
  todayIso: string = getBusinessTodayIso(),
): boolean {
  const age = diffCalendarDays(todayIso, reportDateIso);
  return age >= 0 && age <= POLICY.dailyReport.editCutoffDays;
}

/** Whether a daily report is locked read-only (approved or outside edit window). */
export function isReportLocked(
  report: DailyReport,
  todayIso: string = getBusinessTodayIso(),
): boolean {
  return report.reviewStatus === "approved" || !isWithinReportEditWindow(report.reportDate, todayIso);
}

/**
 * Editable on the same day and the day after only (both draft and submitted,
 * unless already approved).
 */
export function canEditDailyReport(
  report: DailyReport,
  todayIso: string = getBusinessTodayIso(),
): boolean {
  return !isReportLocked(report, todayIso);
}

/**
 * Submittable within the edit window when still a draft or when changes were requested.
 */
export function canSubmitDailyReport(
  report: DailyReport,
  todayIso: string = getBusinessTodayIso(),
): boolean {
  return (
    !isReportLocked(report, todayIso) &&
    (report.status === "draft" || report.reviewStatus === "needs_changes")
  );
}

/** Human-readable lock label for read-only reports, or null if still editable. */
export function getReportLockReason(
  report: DailyReport,
  todayIso: string = getBusinessTodayIso(),
): string | null {
  if (report.reviewStatus === "approved") {
    return "Approved · Read-only";
  }
  if (!isWithinReportEditWindow(report.reportDate, todayIso)) {
    return "Locked · Read-only";
  }
  return null;
}

/** Earliest report_date (YYYY-MM-DD) permitted by backfill policy in business timezone. */
export function getReportBackfillMinDate(
  todayIso: string = getBusinessTodayIso(),
): string {
  return shiftIsoDate(todayIso, -POLICY.dailyReport.backfillWindowDays);
}

import { getBusinessTodayIso, shiftIsoDate } from "@/lib/dates";
import { DEFAULT_POLICY } from "@/lib/policy";
import type { DailyReport } from "@/types/dailyReport";

/** Whether a daily report is locked read-only according to backend `is_editable`. */
export function isReportLocked(report: DailyReport): boolean {
  return !report.isEditable;
}

/**
 * Editable while backend `is_editable` is true.
 */
export function canEditDailyReport(report: DailyReport): boolean {
  return Boolean(report.isEditable);
}

/**
 * Submittable while editable and still a draft or when changes were requested.
 */
export function canSubmitDailyReport(report: DailyReport): boolean {
  return (
    Boolean(report.isEditable) &&
    (report.status === "draft" || report.reviewStatus === "needs_changes")
  );
}

/** Human-readable lock label for read-only reports, or null if still editable. */
export function getReportLockReason(report: DailyReport): string | null {
  if (report.isEditable) {
    return null;
  }
  if (report.reviewStatus === "approved") {
    return "Approved · Read-only";
  }
  return "Locked · Read-only";
}

/** Earliest report_date (YYYY-MM-DD) permitted by backfill policy in business timezone. */
export function getReportBackfillMinDate(
  todayIso: string = getBusinessTodayIso(),
  backfillWindowDays: number = DEFAULT_POLICY.daily_reports.backfill_window_days,
): string {
  return shiftIsoDate(todayIso, -backfillWindowDays);
}

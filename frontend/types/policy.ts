export interface AttendancePolicy {
  work_start_time: string;
  work_end_time: string;
  full_day_minutes: number;
  correction_window_days: number;
  tracked_roles: string[];
}

export interface LeaveTypePolicyItem {
  code: string;
  name: string;
  monthly_allowance: string;
  carries_over: boolean;
  carry_over_max_days: string;
}

export interface CasualCarryOverPolicy {
  carries_over: boolean;
  max_days: string;
}

export interface LeavePolicy {
  monthly_allowance_by_type: LeaveTypePolicyItem[];
  casual_carry_over: CasualCarryOverPolicy;
  revert_window_hours: number;
  reason_min_length: number;
  proof_required_categories: string[];
  travel_proof_window_days: number;
}

export interface DailyReportPolicy {
  edit_cutoff_days: number;
  backfill_window_days: number;
}

export interface CompanyPolicy {
  business_timezone: string;
  working_days: string[];
  working_day_numbers: number[];
  weekly_off_days: string[];
  weekly_off_day_numbers: number[];
  attendance: AttendancePolicy;
  leave: LeavePolicy;
  daily_reports: DailyReportPolicy;
}

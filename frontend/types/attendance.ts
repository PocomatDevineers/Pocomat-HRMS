export type AttendanceStatus =
  | "present"
  | "late"
  | "half_day"
  | "incomplete"
  | "absent"
  | "on_leave"
  | "holiday"
  | "weekly_off";

export interface AttendanceUserSummary {
  id: string;
  email: string;
  employee_id: string;
  role: string;
  first_name: string;
  last_name: string;
}

export interface AttendanceDay {
  id: string;
  user: AttendanceUserSummary;
  date: string; // YYYY-MM-DD
  first_in: string | null; // ISO datetime
  last_out: string | null; // ISO datetime
  worked_minutes: number;
  is_full_day: boolean;
  status: AttendanceStatus;
  is_corrected: boolean;
  source: string;
  created_at: string;
  updated_at: string;
}

export interface AttendanceCorrection {
  id: string;
  user: AttendanceUserSummary;
  date: string;
  corrected_first_in: string | null;
  corrected_last_out: string | null;
  status_override: AttendanceStatus | null;
  reason: string;
  created_by: AttendanceUserSummary;
  created_at: string;
}

export interface AttendanceDevice {
  id: string;
  serial_number: string;
  name: string;
  location: string;
  is_active: boolean;
  timezone: string;
  last_seen_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DeviceUserMapping {
  id: string;
  device_id: string;
  device_serial: string;
  pin: string;
  user: AttendanceUserSummary;
  start_date: string;
  end_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface UnmappedPunchGroup {
  device_id: string;
  device_serial: string;
  device_name: string;
  pin: string;
  punch_count: number;
  last_seen_at: string;
}

export interface RecomputeAttendanceResponse {
  date_from: string;
  date_to: string;
  created: number;
  updated: number;
  deleted: number;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

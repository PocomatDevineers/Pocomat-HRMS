export type NotificationType =
  | "report_submitted"
  | "report_reviewed"
  | "report_reminder"
  | "leave_requested"
  | "leave_decided"
  | "leave_cancelled"
  | "project_member_added"
  | "project_member_removed"
  | "attendance_corrected"
  | (string & {});

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  related_object_type: string;
  related_object_id: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaginatedNotifications {
  count: number;
  next: string | null;
  previous: string | null;
  results: NotificationItem[];
}

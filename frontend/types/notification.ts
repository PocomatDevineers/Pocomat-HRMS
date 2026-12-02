export interface NotificationItem {
  id: string;
  type: string;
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

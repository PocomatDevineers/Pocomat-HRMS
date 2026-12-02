import { api } from "@/lib/api";
import { isMockMode } from "@/lib/auth";
import type { NotificationItem, PaginatedNotifications } from "@/types/notification";

export const notificationService = {
  async getNotifications(params?: {
    is_read?: boolean;
    type?: string;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedNotifications> {
    if (isMockMode()) {
      return { count: 0, next: null, previous: null, results: [] };
    }
    return api<PaginatedNotifications>("/notifications", {
      params: {
        is_read: params?.is_read,
        type: params?.type,
        page: params?.page,
        page_size: params?.page_size ?? 15,
      },
    });
  },

  async getUnreadCount(): Promise<number> {
    if (isMockMode()) return 0;
    const data = await api<{ unread_count: number }>("/notifications/unread-count");
    return data.unread_count;
  },

  async markAsRead(id: string): Promise<NotificationItem> {
    return api<NotificationItem>(`/notifications/${id}/read`, { method: "POST" });
  },

  async markAllAsRead(): Promise<{ marked_count: number }> {
    return api<{ marked_count: number }>("/notifications/read-all", { method: "POST" });
  },
};

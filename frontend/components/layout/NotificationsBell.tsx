"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { notificationService } from "@/services/notificationService";
import { isMockMode } from "@/lib/auth";
import type { SessionUser } from "@/types/auth";
import type { NotificationItem } from "@/types/notification";

function resolveNotificationRoute(n: NotificationItem, user: SessionUser): string | null {
  const isAdmin = user.role === "admin";
  const prefix = isAdmin ? "/admin" : "/employee";

  switch (n.related_object_type) {
    case "leave_request":
    case "LeaveRequest":
      if (n.type === "leave_requested" || n.type === "leave_submitted") {
        return n.related_object_id
          ? `/admin/leave/requests/${n.related_object_id}`
          : "/admin/leave/requests";
      }
      if (n.type === "leave_decided") {
        return n.related_object_id
          ? `/employee/leave/history/${n.related_object_id}`
          : "/employee/leave/history";
      }
      if (n.related_object_id) {
        return isAdmin
          ? `/admin/leave/requests/${n.related_object_id}`
          : `/employee/leave/history/${n.related_object_id}`;
      }
      return isAdmin ? "/admin/leave/requests" : "/employee/leave/history";
    case "report":
    case "daily_report":
    case "DailyReport":
      if (n.type === "report_submitted") {
        return "/admin/team-reports";
      }
      if (n.type === "report_reminder") {
        return isAdmin ? "/admin/daily-reports" : "/employee/daily-reports";
      }
      return `${prefix}/daily-reports`;
    case "project":
    case "Project":
      return n.related_object_id
        ? `${prefix}/projects/${n.related_object_id}`
        : `${prefix}/projects`;
    case "attendance_day":
    case "AttendanceDay":
      return `${prefix}/attendance`;
    default:
      if (n.type === "report_reminder") {
        return isAdmin ? "/admin/daily-reports" : "/employee/daily-reports";
      }
      return null;
  }
}

function formatRelative(iso: string): string {
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  return `${Math.floor(diffHrs / 24)}d ago`;
}

export function NotificationsBell({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadUnread = useCallback(async () => {
    if (isMockMode() || !user.id || user.mustChangePassword) return;
    try {
      const count = await notificationService.getUnreadCount();
      setUnreadCount(count);
    } catch {
      /* silent background poll */
    }
  }, [user.id, user.mustChangePassword]);

  const loadList = useCallback(async () => {
    if (isMockMode() || !user.id || user.mustChangePassword) return;
    setLoading(true);
    try {
      const [data, count] = await Promise.all([
        notificationService.getNotifications({ page_size: 15 }),
        notificationService.getUnreadCount(),
      ]);
      setItems(data.results);
      setUnreadCount(count);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [user.id, user.mustChangePassword]);

  useEffect(() => {
    loadUnread();
    const timer = setInterval(loadUnread, 60000);
    return () => clearInterval(timer);
  }, [loadUnread]);

  useEffect(() => {
    if (open) {
      loadList();
    }
  }, [open, loadList]);

  async function handleItemClick(item: NotificationItem) {
    if (!item.is_read) {
      try {
        await notificationService.markAsRead(item.id);
        setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        /* ignore */
      }
    }
    const target = resolveNotificationRoute(item, user);
    setOpen(false);
    if (target) router.push(target);
  }

  async function handleMarkAllRead() {
    try {
      await notificationService.markAllAsRead();
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      /* ignore */
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="relative ml-auto size-11"
            aria-label="Notifications"
          />
        }
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 ? (
          <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0 sm:w-96">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <span className="text-sm font-semibold">Notifications</span>
          {unreadCount > 0 ? (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          ) : null}
        </div>
        <div className="max-h-96 divide-y overflow-y-auto">
          {loading ? (
            <div className="p-4 text-center text-xs text-muted-foreground">Loading...</div>
          ) : items.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              You have no notifications yet.
            </div>
          ) : (
            items.map((item) => {
              const isReminder = item.type === "report_reminder";
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className={`block w-full px-4 py-3 text-left transition-colors hover:bg-muted/60 ${
                    item.is_read ? "opacity-75" : "bg-primary/5"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      {isReminder ? (
                        <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      ) : null}
                      <span className="truncate text-xs font-semibold text-foreground">
                        {item.title}
                      </span>
                      {isReminder ? (
                        <Badge
                          variant="secondary"
                          className="shrink-0 bg-amber-100 px-1.5 py-0 text-[10px] text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                        >
                          Reminder
                        </Badge>
                      ) : null}
                    </div>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {formatRelative(item.created_at)}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.message}</p>
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

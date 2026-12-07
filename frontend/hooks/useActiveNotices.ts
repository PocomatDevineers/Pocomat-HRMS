"use client";

import { useCallback, useEffect, useState } from "react";
import { useAsync } from "@/hooks/useAsync";
import { noticeService } from "@/services/noticeService";
import type { Notice } from "@/types/notice";

export function useActiveNotices() {
  const [now, setNow] = useState<Date | null>(null);

  // Compute "now" in an effect to avoid hydration mismatch
  useEffect(() => {
    setNow(new Date());
  }, []);

  const fetchNotices = useCallback(async (): Promise<Notice[]> => {
    return noticeService.getNotices();
  }, []);

  const { data, loading, error, reload } = useAsync<Notice[]>(fetchNotices);

  // Filter active notices (only after "now" is available)
  const activeNotices = !now || !data
    ? []
    : data
        .filter((notice) => {
          const publishedAt = new Date(notice.publishedAt);
          const expiresAt = notice.expiresAt ? new Date(notice.expiresAt) : null;

          // Must be published
          if (publishedAt > now) return false;

          // Must not be expired
          if (expiresAt && expiresAt <= now) return false;

          return true;
        })
        .sort((a, b) => {
          // Newest first
          return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
        });

  return {
    notices: activeNotices,
    loading,
    error,
    reload,
  };
}

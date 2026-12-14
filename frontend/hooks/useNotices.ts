"use client";

import { useCallback } from "react";
import { useAsync } from "@/hooks/useAsync";
import { noticeService } from "@/services/noticeService";
import type { Notice } from "@/types/notice";

export function useNotices() {
  const fetchNotices = useCallback(async (): Promise<Notice[]> => {
    return noticeService.getNotices();
  }, []);

  const { data, loading, error, reload } = useAsync<Notice[]>(fetchNotices);

  return {
    notices: data ?? [],
    loading,
    error,
    reload,
  };
}

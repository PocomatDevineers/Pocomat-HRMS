import { api } from "@/lib/api";
import { mockNoticeApi } from "@/mocks/noticeMockApi";
import type { Notice } from "@/types/notice";

const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK_API === "true";

export type CreateNoticePayload = Omit<Notice, "id">;
export type UpdateNoticePayload = Partial<Omit<Notice, "id">>;

export const noticeService = {
  async getNotices(): Promise<Notice[]> {
    if (USE_MOCK) return mockNoticeApi.getNotices();
    
    // TODO: Replace with real API when backend endpoint is available
    // Expected endpoint: GET /notices or GET /announcements
    // Expected response: Notice[] or { count: number; results: Notice[] }
    throw new Error("Real notices API not yet implemented");
  },

  async createNotice(payload: CreateNoticePayload): Promise<Notice> {
    if (USE_MOCK) return mockNoticeApi.createNotice(payload);
    
    // TODO: Replace with real API when backend endpoint is available
    // Expected endpoint: POST /notices
    // Expected request body: CreateNoticePayload
    // Expected response: Notice
    throw new Error("Real notices API not yet implemented");
  },

  async updateNotice(id: string, updates: UpdateNoticePayload): Promise<Notice> {
    if (USE_MOCK) return mockNoticeApi.updateNotice(id, updates);
    
    // TODO: Replace with real API when backend endpoint is available
    // Expected endpoint: PATCH /notices/{id}
    // Expected request body: UpdateNoticePayload
    // Expected response: Notice
    throw new Error("Real notices API not yet implemented");
  },

  async deleteNotice(id: string): Promise<void> {
    if (USE_MOCK) return mockNoticeApi.deleteNotice(id);
    
    // TODO: Replace with real API when backend endpoint is available
    // Expected endpoint: DELETE /notices/{id}
    // Expected response: 204 No Content
    throw new Error("Real notices API not yet implemented");
  },

  // Helper method to expire a notice immediately
  async expireNotice(id: string): Promise<Notice> {
    return this.updateNotice(id, { expiresAt: new Date().toISOString() });
  },
};

import type { Notice } from "@/types/notice";

const STORAGE_KEY = "pocomat_notices";

// Initial sample notices
const INITIAL_NOTICES: Notice[] = [
  {
    id: "n1",
    title: "Office closed Friday",
    body: "The office will be closed this Friday for the public holiday. All employees are advised to plan their work accordingly.",
    priority: "normal",
    publishedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), // 2 days ago
    expiresAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(), // expires in 3 days
  },
  {
    id: "n2",
    title: "Server maintenance tonight",
    body: "The HRMS system will undergo maintenance tonight between 10 PM and 11 PM. Please save your work before 10 PM to avoid data loss.",
    priority: "urgent",
    publishedAt: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(), // 1 hour ago
    expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(), // expires in 12 hours
  },
  {
    id: "n3",
    title: "Upcoming team building event",
    body: "Save the date! Our annual team building event is scheduled for next month. More details to follow.",
    priority: "normal",
    publishedAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days in future
    expiresAt: null,
  },
  {
    id: "n4",
    title: "Q4 performance reviews",
    body: "Q4 performance reviews have been completed. Thank you to all employees for your participation.",
    priority: "normal",
    publishedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days ago
    expiresAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), // expired 7 days ago
  },
];

function loadNotices(): Notice[] {
  if (typeof window === "undefined") return INITIAL_NOTICES;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_NOTICES));
      return INITIAL_NOTICES;
    }
    return JSON.parse(stored);
  } catch {
    return INITIAL_NOTICES;
  }
}

function saveNotices(notices: Notice[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notices));
  } catch (err) {
    console.error("Failed to save notices:", err);
  }
}

export const mockNoticeApi = {
  async getNotices(): Promise<Notice[]> {
    // Simulate API delay
    await new Promise((resolve) => setTimeout(resolve, 300));
    return loadNotices();
  },

  async createNotice(payload: Omit<Notice, "id">): Promise<Notice> {
    await new Promise((resolve) => setTimeout(resolve, 400));
    const notices = loadNotices();
    const newNotice: Notice = {
      ...payload,
      id: `n${Date.now()}`,
    };
    notices.push(newNotice);
    saveNotices(notices);
    return newNotice;
  },

  async updateNotice(id: string, updates: Partial<Omit<Notice, "id">>): Promise<Notice> {
    await new Promise((resolve) => setTimeout(resolve, 400));
    const notices = loadNotices();
    const index = notices.findIndex((n) => n.id === id);
    if (index === -1) {
      throw new Error(`Notice ${id} not found`);
    }
    const updated = { ...notices[index], ...updates };
    notices[index] = updated;
    saveNotices(notices);
    return updated;
  },

  async deleteNotice(id: string): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 400));
    const notices = loadNotices();
    const filtered = notices.filter((n) => n.id !== id);
    if (filtered.length === notices.length) {
      throw new Error(`Notice ${id} not found`);
    }
    saveNotices(filtered);
  },
};

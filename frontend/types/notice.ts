export type NoticePriority = "normal" | "urgent";

export interface Notice {
  id: string;
  title: string;
  body: string;
  priority: NoticePriority;
  publishedAt: string;        // ISO datetime
  expiresAt: string | null;
}
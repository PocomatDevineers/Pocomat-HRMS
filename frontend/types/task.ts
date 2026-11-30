// Task management types
// ⚠️ MOCK ONLY - No backend task app exists yet
// These types are designed to match a potential future backend implementation

// ── Enums ─────────────────────────────────────────────────────────────────────

export type TaskStatus = "todo" | "in_progress" | "completed" | "blocked";
export type TaskPriority = "low" | "medium" | "high" | "urgent";

// ── User Summary (reuse from project types) ──────────────────────────────────

export interface TaskUserSummary {
  id: string;
  email: string;
  employee_id: string;
  role: string;
  first_name: string;
  last_name: string;
}

// ── Project Summary ───────────────────────────────────────────────────────────

export interface TaskProjectSummary {
  id: string;
  name: string;
  status: string;
}

// ── Task ──────────────────────────────────────────────────────────────────────

export interface Task {
  id: string;
  title: string;
  description: string;
  project: TaskProjectSummary;
  assigned_to: TaskUserSummary;
  assigned_by: TaskUserSummary;
  status: TaskStatus;
  priority: TaskPriority;
  assigned_date: string; // YYYY-MM-DD
  due_date: string | null; // YYYY-MM-DD
  completed_date: string | null;
  progress: number; // 0-100
  estimated_hours: number | null;
  actual_hours: number | null;
  created_at: string;
  updated_at: string;
}

// ── Paginated Response ────────────────────────────────────────────────────────

export interface PaginatedTasks {
  count: number;
  next: string | null;
  previous: string | null;
  results: Task[];
}

// ── Request Payloads (for future backend) ────────────────────────────────────

export interface CreateTaskPayload {
  title: string;
  description: string;
  project_id: string;
  assigned_to_id: string;
  priority?: TaskPriority;
  due_date?: string | null;
  estimated_hours?: number | null;
}

export interface UpdateTaskPayload {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  due_date?: string | null;
  progress?: number;
  actual_hours?: number | null;
}

// ── Filter Params ─────────────────────────────────────────────────────────────

export interface TaskFilterParams {
  status?: TaskStatus;
  priority?: TaskPriority;
  project?: string; // UUID
  assigned_to?: string; // UUID
  search?: string; // searches title, description
  overdue?: boolean;
  ordering?: string; // due_date | priority | status | created_at (prefix - for desc)
  page?: number;
  page_size?: number;
}

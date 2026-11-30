// Goal management types
// Mock implementation - backend APIs to be created later

// ── Enums ─────────────────────────────────────────────────────────────────────

export type GoalStatus = "draft" | "active" | "completed" | "cancelled";

export type GoalCategory = "individual" | "team" | "department" | "company";

// ── User Summary ──────────────────────────────────────────────────────────────

export interface GoalUserSummary {
  id: string;
  email: string;
  employee_id: string;
  first_name: string;
  last_name: string;
}

// ── Project Summary ───────────────────────────────────────────────────────────

export interface GoalProjectSummary {
  id: string;
  name: string;
  status: string;
}

// ── Goal ──────────────────────────────────────────────────────────────────────

export interface Goal {
  id: string;
  employee: GoalUserSummary;
  manager: GoalUserSummary | null;
  
  // Basic info
  title: string;
  description: string;
  category: GoalCategory;
  
  // Alignment
  project: GoalProjectSummary | null;
  parent_goal: {
    id: string;
    title: string;
  } | null;
  
  // Status & Progress
  status: GoalStatus;
  progress: number; // 0-100
  
  // Timeline
  start_date: string; // YYYY-MM-DD
  target_date: string;
  completed_at: string | null;
  
  // Metadata
  milestones_count: number;
  updates_count: number;
  
  created_at: string;
  updated_at: string;
}

// ── Goal Milestone ────────────────────────────────────────────────────────────

export interface GoalMilestone {
  id: string;
  goal_id: string;
  title: string;
  description: string;
  due_date: string;
  is_completed: boolean;
  completed_at: string | null;
  order: number;
  created_at: string;
}

// ── Goal Update ───────────────────────────────────────────────────────────────

export interface GoalUpdate {
  id: string;
  goal_id: string;
  author: GoalUserSummary;
  update_text: string;
  progress_percent: number; // Snapshot at time of update
  created_at: string;
}

// ── Goal with Details ─────────────────────────────────────────────────────────

export interface GoalDetail extends Goal {
  milestones: GoalMilestone[];
  updates: GoalUpdate[];
}

// ── Paginated Responses ───────────────────────────────────────────────────────

export interface PaginatedGoals {
  count: number;
  next: string | null;
  previous: string | null;
  results: Goal[];
}

// ── Request Payloads ──────────────────────────────────────────────────────────

export interface CreateGoalPayload {
  title: string;
  description: string;
  category: GoalCategory;
  project_id?: string | null;
  parent_goal_id?: string | null;
  start_date: string;
  target_date: string;
  status?: GoalStatus;
}

export interface UpdateGoalPayload {
  title?: string;
  description?: string;
  category?: GoalCategory;
  project_id?: string | null;
  parent_goal_id?: string | null;
  start_date?: string;
  target_date?: string;
  status?: GoalStatus;
  progress?: number;
}

export interface CreateMilestonePayload {
  title: string;
  description?: string;
  due_date: string;
}

export interface UpdateMilestonePayload {
  title?: string;
  description?: string;
  due_date?: string;
  is_completed?: boolean;
}

export interface CreateGoalUpdatePayload {
  update_text: string;
  progress_percent: number;
}

// ── Filter Params ─────────────────────────────────────────────────────────────

export interface GoalFilterParams {
  status?: GoalStatus;
  category?: GoalCategory;
  project_id?: string;
  employee_id?: string;
  search?: string;
  page?: number;
  page_size?: number;
}

// ── Analytics ─────────────────────────────────────────────────────────────────

export interface GoalAnalytics {
  total_goals: number;
  active_goals: number;
  completed_goals: number;
  cancelled_goals: number;
  average_progress: number;
  completion_rate: number;
  on_track_count: number; // Not overdue
  at_risk_count: number; // Near target date, low progress
  overdue_count: number; // Past target date, not completed
  by_category: {
    category: GoalCategory;
    count: number;
    completed: number;
    average_progress: number;
  }[];
}

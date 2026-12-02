// Performance review and evaluation types
// Mock implementation - backend APIs to be created later

// ── Enums ─────────────────────────────────────────────────────────────────────

export type ReviewStatus = 
  | "not_started" 
  | "self_review_pending"
  | "self_review_submitted"
  | "manager_review_pending"
  | "completed";

export type ReviewCycleStatus = "draft" | "active" | "closed";

export type ReviewRating = 1 | 2 | 3 | 4 | 5;

// ── User Summary ──────────────────────────────────────────────────────────────

export interface ReviewUserSummary {
  id: string;
  email: string;
  employee_id: string;
  first_name: string;
  last_name: string;
  role: string;
}

// ── Review Cycle ──────────────────────────────────────────────────────────────

/** Review cycle/period (quarterly, annual) */
export interface ReviewCycle {
  id: string;
  name: string;
  description: string;
  start_date: string; // YYYY-MM-DD
  end_date: string;
  self_review_deadline: string;
  manager_review_deadline: string;
  status: ReviewCycleStatus;
  created_by: ReviewUserSummary;
  total_reviews: number;
  completed_reviews: number;
  created_at: string;
  updated_at: string;
}

// ── Review Template ───────────────────────────────────────────────────────────

export interface ReviewQuestion {
  id: string;
  question: string;
  type: "text" | "rating" | "textarea";
  required: boolean;
  order: number;
}

export interface ReviewTemplate {
  id: string;
  name: string;
  description: string;
  questions: ReviewQuestion[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// ── Review Answer ─────────────────────────────────────────────────────────────

export interface ReviewAnswer {
  question_id: string;
  answer: string | number;
}

// ── Performance Review ────────────────────────────────────────────────────────

export interface PerformanceReview {
  id: string;
  cycle: {
    id: string;
    name: string;
    end_date: string;
  };
  employee: ReviewUserSummary;
  manager: ReviewUserSummary;
  template: {
    id: string;
    name: string;
  };
  
  // Status
  status: ReviewStatus;
  
  // Self assessment
  self_rating: ReviewRating | null;
  self_comments: string;
  self_assessment: ReviewAnswer[];
  self_submitted_at: string | null;
  
  // Manager assessment
  manager_rating: ReviewRating | null;
  manager_comments: string;
  manager_assessment: ReviewAnswer[];
  manager_submitted_at: string | null;
  
  // Final
  final_rating: ReviewRating | null;
  
  // Timestamps
  created_at: string;
  updated_at: string;
}

// ── Paginated Responses ───────────────────────────────────────────────────────

export interface PaginatedReviews {
  count: number;
  next: string | null;
  previous: string | null;
  results: PerformanceReview[];
}

export interface PaginatedReviewCycles {
  count: number;
  next: string | null;
  previous: string | null;
  results: ReviewCycle[];
}

// ── Request Payloads ──────────────────────────────────────────────────────────

export interface SubmitSelfReviewPayload {
  self_rating: ReviewRating;
  self_comments: string;
  self_assessment: ReviewAnswer[];
}

export interface SubmitManagerReviewPayload {
  manager_rating: ReviewRating;
  manager_comments: string;
  manager_assessment: ReviewAnswer[];
  final_rating?: ReviewRating;
}

export interface CreateReviewCyclePayload {
  name: string;
  description?: string;
  start_date: string;
  end_date: string;
  self_review_deadline: string;
  manager_review_deadline: string;
  status?: ReviewCycleStatus;
}

export interface UpdateReviewCyclePayload {
  name?: string;
  description?: string;
  start_date?: string;
  end_date?: string;
  self_review_deadline?: string;
  manager_review_deadline?: string;
  status?: ReviewCycleStatus;
}

export interface BulkCreateReviewsPayload {
  cycle_id: string;
  template_id: string;
  employee_ids?: string[]; // If empty, create for all employees
}

// ── Filter Params ─────────────────────────────────────────────────────────────

export interface ReviewFilterParams {
  cycle_id?: string;
  status?: ReviewStatus;
  employee_id?: string;
  manager_id?: string;
  search?: string;
  page?: number;
  page_size?: number;
}

export interface ReviewCycleFilterParams {
  status?: ReviewCycleStatus;
  search?: string;
  page?: number;
  page_size?: number;
}

// ── Analytics ─────────────────────────────────────────────────────────────────

export interface ReviewAnalytics {
  cycle_id: string;
  cycle_name: string;
  total_reviews: number;
  completed_reviews: number;
  pending_self_reviews: number;
  pending_manager_reviews: number;
  completion_rate: number;
  average_rating: number;
  rating_distribution: {
    rating: ReviewRating;
    count: number;
    percentage: number;
  }[];
}

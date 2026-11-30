// Performance review service
// Currently uses mock API - will be replaced with real backend

import { performanceMockApi } from "@/mocks/performanceMockApi";
import type {
  PerformanceReview,
  PaginatedReviews,
  ReviewCycle,
  PaginatedReviewCycles,
  ReviewTemplate,
  SubmitSelfReviewPayload,
  SubmitManagerReviewPayload,
  CreateReviewCyclePayload,
  UpdateReviewCyclePayload,
  ReviewFilterParams,
  ReviewCycleFilterParams,
  ReviewAnalytics,
} from "@/types/performance";

// Check if mock API should be used
const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK_API === "true";

export const performanceService = {
  // ── Employee Reviews ─────────────────────────────────────────────────────────

  /**
   * GET /api/v1/me/reviews
   * List my performance reviews
   */
  async getMyReviews(filters?: ReviewFilterParams): Promise<PaginatedReviews> {
    if (USE_MOCK) return performanceMockApi.getMyReviews(filters);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  /**
   * GET /api/v1/me/reviews/:id
   * Get single review details
   */
  async getMyReview(id: string): Promise<PerformanceReview> {
    if (USE_MOCK) return performanceMockApi.getMyReview(id);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  /**
   * POST /api/v1/me/reviews/:id/self-assessment
   * Submit self review
   */
  async submitSelfReview(id: string, payload: SubmitSelfReviewPayload): Promise<PerformanceReview> {
    if (USE_MOCK) return performanceMockApi.submitSelfReview(id, payload);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  // ── Manager Reviews ──────────────────────────────────────────────────────────

  /**
   * GET /api/v1/reviews/team
   * List team member reviews
   */
  async getTeamReviews(filters?: ReviewFilterParams): Promise<PaginatedReviews> {
    if (USE_MOCK) return performanceMockApi.getTeamReviews(filters);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  /**
   * GET /api/v1/reviews/team/:id
   * Get team member review
   */
  async getTeamReview(id: string): Promise<PerformanceReview> {
    if (USE_MOCK) return performanceMockApi.getTeamReview(id);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  /**
   * POST /api/v1/reviews/:id/manager-assessment
   * Submit manager review
   */
  async submitManagerReview(
    id: string,
    payload: SubmitManagerReviewPayload
  ): Promise<PerformanceReview> {
    if (USE_MOCK) return performanceMockApi.submitManagerReview(id, payload);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  // ── Admin Review Cycles ──────────────────────────────────────────────────────

  /**
   * GET /api/v1/admin/review-cycles
   * List all review cycles
   */
  async getReviewCycles(filters?: ReviewCycleFilterParams): Promise<PaginatedReviewCycles> {
    if (USE_MOCK) return performanceMockApi.getReviewCycles(filters);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  /**
   * GET /api/v1/admin/review-cycles/:id
   * Get single cycle
   */
  async getReviewCycle(id: string): Promise<ReviewCycle> {
    if (USE_MOCK) return performanceMockApi.getReviewCycle(id);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  /**
   * POST /api/v1/admin/review-cycles
   * Create new review cycle
   */
  async createReviewCycle(payload: CreateReviewCyclePayload): Promise<ReviewCycle> {
    if (USE_MOCK) return performanceMockApi.createReviewCycle(payload);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  /**
   * PATCH /api/v1/admin/review-cycles/:id
   * Update review cycle
   */
  async updateReviewCycle(id: string, payload: UpdateReviewCyclePayload): Promise<ReviewCycle> {
    if (USE_MOCK) return performanceMockApi.updateReviewCycle(id, payload);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  // ── Admin Reviews ────────────────────────────────────────────────────────────

  /**
   * GET /api/v1/admin/reviews
   * List all reviews (admin view)
   */
  async getAllReviews(filters?: ReviewFilterParams): Promise<PaginatedReviews> {
    if (USE_MOCK) return performanceMockApi.getAllReviews(filters);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  /**
   * GET /api/v1/admin/review-templates/:id
   * Get review template
   */
  async getReviewTemplate(id: string): Promise<ReviewTemplate> {
    if (USE_MOCK) return performanceMockApi.getReviewTemplate(id);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  // ── Analytics ────────────────────────────────────────────────────────────────

  /**
   * GET /api/v1/admin/reviews/analytics
   * Get review analytics for a cycle
   */
  async getReviewAnalytics(cycleId: string): Promise<ReviewAnalytics> {
    if (USE_MOCK) return performanceMockApi.getReviewAnalytics(cycleId);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },
};

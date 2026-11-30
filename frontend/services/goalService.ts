// Goal management service
// Currently uses mock API - will be replaced with real backend

import { goalMockApi } from "@/mocks/goalMockApi";
import type {
  Goal,
  GoalDetail,
  PaginatedGoals,
  GoalMilestone,
  GoalUpdate,
  CreateGoalPayload,
  UpdateGoalPayload,
  CreateMilestonePayload,
  UpdateMilestonePayload,
  CreateGoalUpdatePayload,
  GoalFilterParams,
  GoalAnalytics,
} from "@/types/goal";

// Check if mock API should be used
const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK_API === "true";

export const goalService = {
  // ── Employee Goals ───────────────────────────────────────────────────────────

  /**
   * GET /api/v1/me/goals
   * List my goals
   */
  async getMyGoals(filters?: GoalFilterParams): Promise<PaginatedGoals> {
    if (USE_MOCK) return goalMockApi.getMyGoals(filters);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  /**
   * GET /api/v1/me/goals/:id
   * Get single goal with details
   */
  async getMyGoal(id: string): Promise<GoalDetail> {
    if (USE_MOCK) return goalMockApi.getMyGoal(id);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  /**
   * POST /api/v1/me/goals
   * Create new goal
   */
  async createGoal(payload: CreateGoalPayload): Promise<Goal> {
    if (USE_MOCK) return goalMockApi.createGoal(payload);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  /**
   * PATCH /api/v1/me/goals/:id
   * Update goal
   */
  async updateGoal(id: string, payload: UpdateGoalPayload): Promise<Goal> {
    if (USE_MOCK) return goalMockApi.updateGoal(id, payload);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  /**
   * DELETE /api/v1/me/goals/:id
   * Delete goal
   */
  async deleteGoal(id: string): Promise<void> {
    if (USE_MOCK) return goalMockApi.deleteGoal(id);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  // ── Milestones ───────────────────────────────────────────────────────────────

  /**
   * POST /api/v1/me/goals/:id/milestones
   * Add milestone to goal
   */
  async createMilestone(goalId: string, payload: CreateMilestonePayload): Promise<GoalMilestone> {
    if (USE_MOCK) return goalMockApi.createMilestone(goalId, payload);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  /**
   * PATCH /api/v1/goals/milestones/:id
   * Update milestone (e.g., mark complete)
   */
  async updateMilestone(id: string, payload: UpdateMilestonePayload): Promise<GoalMilestone> {
    if (USE_MOCK) return goalMockApi.updateMilestone(id, payload);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  // ── Updates ──────────────────────────────────────────────────────────────────

  /**
   * POST /api/v1/me/goals/:id/updates
   * Add progress update
   */
  async createGoalUpdate(goalId: string, payload: CreateGoalUpdatePayload): Promise<GoalUpdate> {
    if (USE_MOCK) return goalMockApi.createGoalUpdate(goalId, payload);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  // ── Team Goals (Manager view) ────────────────────────────────────────────────

  /**
   * GET /api/v1/goals/team
   * List team member goals
   */
  async getTeamGoals(filters?: GoalFilterParams): Promise<PaginatedGoals> {
    if (USE_MOCK) return goalMockApi.getTeamGoals(filters);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  /**
   * GET /api/v1/goals/team/:id
   * Get team member goal
   */
  async getTeamGoal(id: string): Promise<GoalDetail> {
    if (USE_MOCK) return goalMockApi.getTeamGoal(id);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },

  // ── Analytics ────────────────────────────────────────────────────────────────

  /**
   * GET /api/v1/goals/analytics
   * Get goal analytics
   */
  async getGoalAnalytics(filters?: GoalFilterParams): Promise<GoalAnalytics> {
    if (USE_MOCK) return goalMockApi.getGoalAnalytics(filters);
    // TODO: Implement real API call
    throw new Error("Backend API not implemented");
  },
};

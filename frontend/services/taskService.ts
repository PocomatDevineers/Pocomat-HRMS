/**
 * ⚠️ MOCK ONLY - Task Service
 * 
 * Backend has NO task app yet. This service only uses mock data.
 * When backend task API is built, add real API calls here following
 * the projectService.ts pattern with USE_MOCK flag.
 */

import type {
  CreateTaskPayload,
  PaginatedTasks,
  Task,
  TaskFilterParams,
  UpdateTaskPayload,
} from "@/types/task";
import { mockTaskApi } from "@/mocks/taskMockApi";

// Always use mock for now since no backend exists
const USE_MOCK = true;

export const taskService = {
  /**
   * Get tasks assigned to current user
   * Future: GET /api/v1/me/tasks
   */
  async getMyTasks(filters?: TaskFilterParams): Promise<PaginatedTasks> {
    if (USE_MOCK) return mockTaskApi.getMyTasks(filters);
    throw new Error("Backend task API not implemented yet");
  },

  /**
   * Get single task by ID
   * Future: GET /api/v1/tasks/:id
   */
  async getTask(id: string): Promise<Task> {
    if (USE_MOCK) return mockTaskApi.getTask(id);
    throw new Error("Backend task API not implemented yet");
  },

  /**
   * Create new task (project leads only)
   * Future: POST /api/v1/tasks
   */
  async createTask(payload: CreateTaskPayload): Promise<Task> {
    if (USE_MOCK) return mockTaskApi.createTask(payload);
    throw new Error("Backend task API not implemented yet");
  },

  /**
   * Update task (assigned user can update progress, assigned_by can update everything)
   * Future: PATCH /api/v1/tasks/:id
   */
  async updateTask(id: string, payload: UpdateTaskPayload): Promise<Task> {
    if (USE_MOCK) return mockTaskApi.updateTask(id, payload);
    throw new Error("Backend task API not implemented yet");
  },

  /**
   * Delete task (project leads/admin only)
   * Future: DELETE /api/v1/tasks/:id
   */
  async deleteTask(id: string): Promise<void> {
    if (USE_MOCK) return mockTaskApi.deleteTask(id);
    throw new Error("Backend task API not implemented yet");
  },
};

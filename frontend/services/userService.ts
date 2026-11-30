// User management API service
// Backend: accounts/api/urls.py

import { api } from "@/lib/api";
import type {
  User,
  PaginatedUsers,
  UserFilterParams,
  CreateUserPayload,
  CreateUserResponse,
  UpdateUserPayload,
  UserActionPayload,
  AdminResetPasswordResponse,
} from "@/types/user";

// Build query string for filters
const toQuery = (p: UserFilterParams = {}) => {
  const query: Record<string, string | number | undefined> = {
    page: p.page,
    page_size: p.page_size,
  };

  // Add other params (convert boolean to string)
  Object.entries(p).forEach(([key, value]) => {
    if (key !== "page" && key !== "page_size" && value !== undefined) {
      query[key] = typeof value === "boolean" ? (value ? "true" : "false") : (value as string | number);
    }
  });

  return query;
};

export const userService = {
  // ── Users ───────────────────────────────────────────────────────────────────

  /**
   * GET /api/v1/users
   * List users scoped by role (admin: all, manager: managed departments, employee: self)
   */
  async getUsers(filters?: UserFilterParams): Promise<PaginatedUsers> {
    const data = await api<PaginatedUsers>("/users", { params: toQuery(filters) });
    return data;
  },

  /**
   * GET /api/v1/users/:id
   * Get single user (scoped to visible users)
   */
  async getUser(id: string): Promise<User> {
    const data = await api<User>(`/users/${id}`);
    return data;
  },

  /**
   * POST /api/v1/users
   * Create user (Admin only)
   */
  async createUser(payload: CreateUserPayload): Promise<CreateUserResponse> {
    const data = await api<CreateUserResponse>("/users", {
      method: "POST",
      body: payload,
    });
    return data;
  },

  /**
   * PATCH /api/v1/users/:id
   * Update user or profile fields (Admin only)
   */
  async updateUser(id: string, payload: UpdateUserPayload): Promise<User> {
    const data = await api<User>(`/users/${id}`, {
      method: "PATCH",
      body: payload,
    });
    return data;
  },

  /**
   * POST /api/v1/users/:id/activate
   * Activate user (Admin only)
   */
  async activateUser(id: string, payload?: UserActionPayload): Promise<User> {
    const data = await api<User>(`/users/${id}/activate`, {
      method: "POST",
      body: payload || {},
    });
    return data;
  },

  /**
   * POST /api/v1/users/:id/deactivate
   * Deactivate user (Admin only)
   */
  async deactivateUser(id: string, payload?: UserActionPayload): Promise<User> {
    const data = await api<User>(`/users/${id}/deactivate`, {
      method: "POST",
      body: payload || {},
    });
    return data;
  },

  /**
   * POST /api/v1/users/:id/reset-password
   * Admin password reset (returns temporary password)
   */
  async resetPassword(id: string, payload?: UserActionPayload): Promise<AdminResetPasswordResponse> {
    const data = await api<AdminResetPasswordResponse>(`/users/${id}/reset-password`, {
      method: "POST",
      body: payload || {},
    });
    return data;
  },

  /**
   * GET /api/v1/me
   * Get current authenticated user
   */
  async getCurrentUser(): Promise<User> {
    const data = await api<User>("/me");
    return data;
  },
};

import { api } from "@/lib/api";
import type { UserProfile } from "@/types/profile";

export interface TokenPairResponse {
  access: string;
  refresh: string;
  must_change_password: boolean;
}

export interface LoginResponse extends TokenPairResponse {
  user: UserProfile;
}

export interface GoogleOAuthConfig {
  enabled: boolean;
  client_id: string;
}

export const authService = {
  async login(email: string, password: string): Promise<LoginResponse> {
    return api<LoginResponse>("/auth/login", {
      method: "POST",
      body: { email, password },
      skipAuthRefresh: true,
    });
  },

  async getGoogleConfig(): Promise<GoogleOAuthConfig> {
    return api<GoogleOAuthConfig>("/auth/google/config", {
      method: "GET",
      skipAuthRefresh: true,
    });
  },

  async loginWithGoogle(credential: string): Promise<LoginResponse> {
    return api<LoginResponse>("/auth/google", {
      method: "POST",
      body: { credential },
      skipAuthRefresh: true,
    });
  },

  async refresh(refreshToken: string): Promise<TokenPairResponse> {
    return api<TokenPairResponse>("/auth/refresh", {
      method: "POST",
      body: { refresh: refreshToken },
      skipAuthRefresh: true,
    });
  },

  async logout(refreshToken: string): Promise<void> {
    await api<void>("/auth/logout", {
      method: "POST",
      body: { refresh: refreshToken },
      skipAuthRefresh: true,
    });
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<TokenPairResponse> {
    return api<TokenPairResponse>("/auth/password/change", {
      method: "POST",
      body: { current_password: currentPassword, new_password: newPassword },
    });
  },

  async requestPasswordReset(email: string): Promise<{ detail: string }> {
    return api<{ detail: string }>("/auth/password/reset/request", {
      method: "POST",
      body: { email },
      skipAuthRefresh: true,
    });
  },

  async confirmPasswordReset(
    uid: string,
    token: string,
    newPassword: string,
  ): Promise<{ detail: string }> {
    return api<{ detail: string }>("/auth/password/reset/confirm", {
      method: "POST",
      body: { uid, token, new_password: newPassword },
      skipAuthRefresh: true,
    });
  },

  async getMe(): Promise<UserProfile> {
    return api<UserProfile>("/me");
  },
};

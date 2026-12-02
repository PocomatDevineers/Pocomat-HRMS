import { api } from "@/lib/api";
import { isMockMode, syncAuthFromUserProfile } from "@/lib/auth";
import { mockUserProfile } from "@/mocks/profileMockApi";
import type { UserProfile } from "@/types/profile";

export interface SelfUpdateProfilePayload {
  first_name?: string;
  last_name?: string;
  phone?: string;
}

export async function getMyProfile(): Promise<UserProfile> {
  if (isMockMode()) {
    return mockUserProfile;
  }
  const user = await api<UserProfile>("/me");
  syncAuthFromUserProfile(user);
  return user;
}

export async function updateMyProfile(payload: SelfUpdateProfilePayload): Promise<UserProfile> {
  if (isMockMode()) {
    return {
      ...mockUserProfile,
      profile: mockUserProfile.profile ? { ...mockUserProfile.profile, ...payload } : null,
    };
  }
  const updated = await api<UserProfile>("/me", {
    method: "PATCH",
    body: payload,
  });
  syncAuthFromUserProfile(updated);
  return updated;
}

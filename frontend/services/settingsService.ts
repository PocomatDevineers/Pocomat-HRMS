import { isMockMode } from "@/lib/auth";
import { api } from "@/lib/api";
import { mockSettingsApi } from "@/mocks/settingsMockApi";
import type { SystemSettings } from "@/types/settings";

export const settingsService = {
  async getSettings(): Promise<SystemSettings> {
    if (isMockMode()) {
      return mockSettingsApi.getSettings();
    }
    return api<SystemSettings>("/settings");
  },

  async updateSettings(payload: Partial<SystemSettings>): Promise<SystemSettings> {
    if (isMockMode()) {
      return mockSettingsApi.updateSettings(payload);
    }
    return api<SystemSettings>("/settings", {
      method: "PATCH",
      body: payload,
    });
  },
};

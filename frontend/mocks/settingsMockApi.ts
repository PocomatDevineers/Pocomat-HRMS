// Mock system settings API
// MOCK ONLY - No backend settings endpoint exists

import type { SystemSettings } from "@/types/settings";

// Default system settings
export const mockSystemSettings: SystemSettings = {
  general: {
    companyName: "POCOMAT Technologies",
    companyEmail: "hr@pocomat.com",
    companyPhone: "+977-01-5555555",
    companyAddress: "Kathmandu, Nepal",
    fiscalYearStart: "04-01", // April 1
    workingDaysPerWeek: 5,
    defaultTimezone: "Asia/Kathmandu",
  },
  leave: {
    enableLeaveCarryForward: true,
    maxCarryForwardDays: 10,
    requireApprovalForCancellation: true,
    advanceNoticeRequired: 3,
    retroactiveApplicationAllowed: true,
    retroactiveDaysLimit: 7,
  },
  projects: {
    enableProjectProposals: true,
    requireApprovalForProjectCreation: true,
    defaultProjectDuration: 6,
    allowMemberSelfAssignment: false,
    enableTaskManagement: true,
  },
  notifications: {
    emailNotificationsEnabled: true,
    notifyOnLeaveApproval: true,
    notifyOnLeaveRejection: true,
    notifyOnProjectAssignment: true,
    notifyOnTaskAssignment: true,
    notifyOnReportReview: true,
    dailyDigestEnabled: true,
    dailyDigestTime: "09:00",
  },
};

// Simulate async delay
const delay = () => new Promise((resolve) => setTimeout(resolve, 500));

export const mockSettingsApi = {
  async getSettings(): Promise<SystemSettings> {
    await delay();
    // Return a copy to prevent mutations
    return JSON.parse(JSON.stringify(mockSystemSettings));
  },

  async updateSettings(settings: Partial<SystemSettings>): Promise<SystemSettings> {
    await delay();
    // In a real app, this would persist to backend
    Object.assign(mockSystemSettings, settings);
    return JSON.parse(JSON.stringify(mockSystemSettings));
  },
};

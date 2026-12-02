// System configuration types
// MOCK ONLY - No backend settings API exists

// ── System Settings ───────────────────────────────────────────────────────────

export interface SystemSettings {
  general: GeneralSettings;
  leave: LeaveSettings;
  projects: ProjectSettings;
  notifications: NotificationSettings;
}

export interface GeneralSettings {
  companyName: string;
  companyEmail: string;
  companyPhone: string;
  companyAddress: string;
  fiscalYearStart: string; // MM-DD format (e.g., "04-01" for April 1)
  workingDaysPerWeek: number;
  defaultTimezone: string;
}

export interface LeaveSettings {
  enableLeaveCarryForward: boolean;
  maxCarryForwardDays: number;
  requireApprovalForCancellation: boolean;
  advanceNoticeRequired: number; // days
  retroactiveApplicationAllowed: boolean;
  retroactiveDaysLimit: number;
}

export interface ProjectSettings {
  enableProjectProposals: boolean;
  requireApprovalForProjectCreation: boolean;
  defaultProjectDuration: number; // months
  allowMemberSelfAssignment: boolean;
  enableTaskManagement: boolean;
}

export interface NotificationSettings {
  emailNotificationsEnabled: boolean;
  notifyOnLeaveApproval: boolean;
  notifyOnLeaveRejection: boolean;
  notifyOnProjectAssignment: boolean;
  notifyOnTaskAssignment: boolean;
  notifyOnReportReview: boolean;
  dailyDigestEnabled: boolean;
  dailyDigestTime: string; // HH:mm format (e.g., "09:00")
}

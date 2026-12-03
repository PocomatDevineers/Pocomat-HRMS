/**
 * Central frontend policy configuration mirroring backend defaults.
 * Keep all policy windows, hours, limits, and categories here so policy
 * adjustments require a single edit until a public backend policy endpoint exists.
 */
export const POLICY = {
  businessTimezone: "Asia/Kathmandu",
  businessTimezoneOffset: "+05:45",

  workingHours: {
    startTime: "10:00",
    endTime: "15:00",
    startLabel: "10:00 AM",
    endLabel: "3:00 PM",
    label: "10:00 AM – 3:00 PM",
    fullDayMinutes: 300,
  },

  workingDays: {
    label: "Monday to Friday",
    weeklyOffLabel: "Saturday & Sunday",
    weeklyOffJsDays: [0, 6] as const,
  },

  attendance: {
    correctionWindowDays: 3,
    enableHalfDayStatus: false,
  },

  leave: {
    monthlyAllowanceDays: 1,
    casualCarryOverMaxDays: 1,
    revertWindowHours: 24,
    reasonMinLength: 10,
    reasonMaxLength: 1000,
    proofRequiredCategories: ["sick", "travel"] as const,
    travelProofWindowDays: 0,
    documentMaxFiles: 5,
    documentMaxBytes: 5 * 1024 * 1024,
    acceptedDocumentExtensions: ".pdf,.jpg,.jpeg,.png",
    acceptedDocumentMimeTypes: ["application/pdf", "image/jpeg", "image/png"] as const,
  },

  dailyReport: {
    deadlineLabel: "midnight (12:00 AM)",
    editCutoffDays: 1,
    backfillWindowDays: 1,
    maxContentLength: 2000,
    reminderTime: "20:00",
  },
} as const;

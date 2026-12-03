import { z } from "zod";
import { CLIENT_POLICY, DEFAULT_POLICY } from "@/lib/policy";

export function createLeaveRequestSchema(
  reasonMinLength: number = DEFAULT_POLICY.leave.reason_min_length,
) {
  return z
    .object({
      leaveTypeId: z.string().min(1, "Select a leave type"),
      startDate: z.string().min(1, "Select a start date"),
      endDate: z.string().min(1, "Select an end date"),
      isHalfDay: z.boolean(),
      reasonCategory: z.enum(["sick", "travel", "other"], {
        message: "Select a reason category",
      }),
      reason: z
        .string()
        .trim()
        .min(reasonMinLength, `Reason must be at least ${reasonMinLength} characters`)
        .max(
          CLIENT_POLICY.leave.reasonMaxLength,
          `Reason cannot exceed ${CLIENT_POLICY.leave.reasonMaxLength} characters`,
        ),
    })
    .refine((v) => !v.startDate || !v.endDate || v.endDate >= v.startDate, {
      path: ["endDate"],
      message: "End date cannot be before the start date",
    })
    .refine((v) => !v.isHalfDay || !v.startDate || !v.endDate || v.startDate === v.endDate, {
      path: ["endDate"],
      message: "Half-day leave must be for a single day",
    });
}

export const leaveRequestSchema = createLeaveRequestSchema();

export type LeaveRequestFormValues = z.infer<typeof leaveRequestSchema>;

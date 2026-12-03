import { z } from "zod";
import { POLICY } from "@/lib/policy";

export const leaveRequestSchema = z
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
      .min(
        POLICY.leave.reasonMinLength,
        `Reason must be at least ${POLICY.leave.reasonMinLength} characters`,
      )
      .max(
        POLICY.leave.reasonMaxLength,
        `Reason cannot exceed ${POLICY.leave.reasonMaxLength} characters`,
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

export type LeaveRequestFormValues = z.infer<typeof leaveRequestSchema>;

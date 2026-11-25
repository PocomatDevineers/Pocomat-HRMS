import { z } from "zod";

export const leaveRequestSchema = z
  .object({
    leaveTypeId: z.string().min(1, "Select a leave type"),
    startDate: z.string().min(1, "Select a start date"),
    endDate: z.string().min(1, "Select an end date"),
    isHalfDay: z.boolean(),
    reason: z.string().max(1000),
  })
  .refine((v) => !v.startDate || !v.endDate || v.endDate >= v.startDate, {
    path: ["endDate"],
    message: "End date cannot be before the start date",
  });

export type LeaveRequestFormValues = z.infer<typeof leaveRequestSchema>;
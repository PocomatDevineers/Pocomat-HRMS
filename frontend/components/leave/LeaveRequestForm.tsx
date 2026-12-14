"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getNonFieldError, mapFieldErrors } from "@/lib/errorHelpers";
import { leaveRequestSchema, type LeaveRequestFormValues } from "@/schemas/leaveSchema";
import type { LeaveType } from "@/types/leave";

interface LeaveRequestFormProps {
  leaveTypes: LeaveType[];
  onSubmit: (values: LeaveRequestFormValues) => Promise<void>;
  onCancel?: () => void;
  defaultValues?: Partial<LeaveRequestFormValues>;
  submitLabel?: string;
  className?: string;
}

const FIELD_HEIGHT = "h-11 md:h-9";

/**
 * Form for creating a leave request.
 * - Validates with the Zod schema, then maps backend (DRF) errors onto the fields.
 * - No document upload and no handover notes: the backend does not accept them.
 * - No duration preview: the backend calculates working days and is authoritative.
 * - Backdating and overlap rules are enforced by the server; its messages are shown here.
 */
export function LeaveRequestForm({
  leaveTypes,
  onSubmit,
  onCancel,
  defaultValues,
  submitLabel = "Submit request",
  className = "",
}: LeaveRequestFormProps) {
  const [formData, setFormData] = useState<LeaveRequestFormValues>({
    leaveTypeId: defaultValues?.leaveTypeId ?? "",
    startDate: defaultValues?.startDate ?? "",
    endDate: defaultValues?.endDate ?? "",
    isHalfDay: defaultValues?.isHalfDay ?? false,
    reason: defaultValues?.reason ?? "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [nonFieldError, setNonFieldError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Base UI's Select needs {value, label} items so the trigger shows the name, not the UUID
  const typeItems = useMemo(
    () => leaveTypes.map((t) => ({ value: t.id, label: t.name })),
    [leaveTypes],
  );

  const handleChange = (field: keyof LeaveRequestFormValues, value: string | boolean) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (nonFieldError) setNonFieldError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setErrors({});
    setNonFieldError("");

    // Client-side validation (required fields, end date not before start date)
    const result = leaveRequestSchema.safeParse(formData);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = String(issue.path[0] ?? "");
        if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(result.data);
      // Success: the parent shows the confirmation and navigates or reloads.
    } catch (error) {
      // Server validation errors: put them on the matching fields / the top alert
      const fieldErrors = mapFieldErrors(error);
      if (fieldErrors) setErrors(fieldErrors);

      const nonField = getNonFieldError(error);
      if (nonField) setNonFieldError(nonField);

      // Network or 5xx errors: let the parent toast them
      if (!fieldErrors && !nonField) throw error;
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={`space-y-4 md:space-y-5 ${className}`}
    >
      {nonFieldError && (
        <div
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          role="alert"
        >
          {nonFieldError}
        </div>
      )}

      {/* Leave type */}
      <div className="space-y-2">
        <Label htmlFor="leaveTypeId">
          Leave type <span className="text-destructive">*</span>
        </Label>
        <Select
          value={formData.leaveTypeId || null}
          onValueChange={(value) => handleChange("leaveTypeId", value ?? "")}
        >
          <SelectTrigger
            id="leaveTypeId"
            aria-invalid={!!errors.leaveTypeId}
            aria-describedby={errors.leaveTypeId ? "leaveTypeId-error" : undefined}
          >
            <SelectValue placeholder="Select leave type">
              {formData.leaveTypeId
                ? typeItems.find((item) => item.value === formData.leaveTypeId)?.label
                : "Select leave type"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {typeItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.leaveTypeId && (
          <p id="leaveTypeId-error" className="text-sm text-destructive" role="alert">
            {errors.leaveTypeId}
          </p>
        )}
      </div>

      {/* Dates: one column on phones, two from sm */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="startDate">
            Start date <span className="text-destructive">*</span>
          </Label>
          <Input
            type="date"
            id="startDate"
            className={FIELD_HEIGHT}
            value={formData.startDate}
            onChange={(e) => handleChange("startDate", e.target.value)}
            aria-invalid={!!errors.startDate}
            aria-describedby={errors.startDate ? "startDate-error" : undefined}
          />
          {errors.startDate && (
            <p id="startDate-error" className="text-sm text-destructive" role="alert">
              {errors.startDate}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="endDate">
            End date <span className="text-destructive">*</span>
          </Label>
          <Input
            type="date"
            id="endDate"
            className={FIELD_HEIGHT}
            value={formData.endDate}
            onChange={(e) => handleChange("endDate", e.target.value)}
            aria-invalid={!!errors.endDate}
            aria-describedby={errors.endDate ? "endDate-error" : undefined}
            min={formData.startDate || undefined}
          />
          {errors.endDate && (
            <p id="endDate-error" className="text-sm text-destructive" role="alert">
              {errors.endDate}
            </p>
          )}
        </div>
      </div>

      {/* Half day */}
      <div className="space-y-1">
        <div className="flex min-h-11 items-center gap-3 md:min-h-0">
          <input
            type="checkbox"
            id="isHalfDay"
            checked={formData.isHalfDay}
            onChange={(e) => handleChange("isHalfDay", e.target.checked)}
            className="h-5 w-5 rounded border-input accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:h-4 md:w-4"
          />
          <Label htmlFor="isHalfDay" className="cursor-pointer font-normal">
            This is a half-day leave
          </Label>
        </div>
        {errors.isHalfDay && (
          <p className="text-sm text-destructive" role="alert">
            {errors.isHalfDay}
          </p>
        )}
      </div>

      {/* Reason */}
      <div className="space-y-2">
        <Label htmlFor="reason">Reason (optional)</Label>
        <Textarea
          id="reason"
          value={formData.reason}
          onChange={(e) => handleChange("reason", e.target.value)}
          placeholder="Briefly explain the reason for your leave"
          rows={4}
          maxLength={1000}
          aria-invalid={!!errors.reason}
          aria-describedby={errors.reason ? "reason-error" : undefined}
        />
        <div className="flex justify-between text-xs text-muted-foreground">
          <span id="reason-error" className={errors.reason ? "text-destructive" : undefined}>
            {errors.reason ?? ""}
          </span>
          <span>{formData.reason.length}/1000</span>
        </div>
      </div>

      <div className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
        Working days are calculated by the system after you submit, based on company rules.
      </div>

      {/* Actions: full width on phones */}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={submitting}
            className={`${FIELD_HEIGHT} w-full sm:w-auto`}
          >
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          disabled={submitting}
          className={`${FIELD_HEIGHT} w-full sm:w-auto`}
        >
          {submitting ? "Submitting…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
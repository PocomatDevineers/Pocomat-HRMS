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
import { usePolicy } from "@/hooks/usePolicy";
import { getErrorMessage, getNonFieldError, mapFieldErrors } from "@/lib/errorHelpers";
import { CLIENT_POLICY, formatDayListLabel } from "@/lib/policy";
import { createLeaveRequestSchema, type LeaveRequestFormValues } from "@/schemas/leaveSchema";
import type { LeaveType } from "@/types/leave";

interface LeaveRequestFormProps {
  leaveTypes: LeaveType[];
  onSubmit: (values: LeaveRequestFormValues) => Promise<void>;
  onCancel?: () => void;
  defaultValues?: Partial<LeaveRequestFormValues>;
  submitLabel?: string;
  className?: string;
}

const FORM_FIELD_KEYS = new Set<string>([
  "leaveTypeId",
  "startDate",
  "endDate",
  "isHalfDay",
  "reasonCategory",
  "reason",
]);

const REASON_CATEGORY_ITEMS = [
  { value: "sick", label: "Sick / Medical" },
  { value: "travel", label: "Travel / Far trip" },
  { value: "other", label: "Other" },
];

export function LeaveRequestForm({
  leaveTypes,
  onSubmit,
  onCancel,
  defaultValues,
  submitLabel = "Submit request",
  className = "",
}: LeaveRequestFormProps) {
  const { policy, loading: policyLoading } = usePolicy();
  const validationSchema = useMemo(
    () => createLeaveRequestSchema(policy.leave.reason_min_length),
    [policy.leave.reason_min_length],
  );
  const [formData, setFormData] = useState<LeaveRequestFormValues>({
    leaveTypeId: defaultValues?.leaveTypeId ?? "",
    startDate: defaultValues?.startDate ?? "",
    endDate: defaultValues?.endDate ?? "",
    isHalfDay: defaultValues?.isHalfDay ?? false,
    reasonCategory: defaultValues?.reasonCategory ?? "other",
    reason: defaultValues?.reason ?? "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [nonFieldError, setNonFieldError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const typeItems = useMemo(
    () => leaveTypes.map((t) => ({ value: t.id, label: t.name })),
    [leaveTypes],
  );

  const handleChange = (field: keyof LeaveRequestFormValues, value: string | boolean) => {
    setFormData((prev) => {
      const next = { ...prev, [field]: value };
      if (field === "isHalfDay" && value === true && prev.startDate) {
        next.endDate = prev.startDate;
      }
      if (field === "startDate" && prev.isHalfDay && typeof value === "string") {
        next.endDate = value;
      }
      return next;
    });
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (field === "isHalfDay" && value === true && errors.endDate) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next.endDate;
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

    const result = validationSchema.safeParse(formData);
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
    } catch (error) {
      const allFieldErrors = mapFieldErrors(error);
      const visibleFieldErrors: Record<string, string> = {};
      if (allFieldErrors) {
        for (const [k, v] of Object.entries(allFieldErrors)) {
          if (FORM_FIELD_KEYS.has(k)) visibleFieldErrors[k] = v;
        }
      }
      const hasVisibleFieldErrors = Object.keys(visibleFieldErrors).length > 0;
      if (hasVisibleFieldErrors) setErrors(visibleFieldErrors);

      const nonField = getNonFieldError(error);
      if (nonField) {
        setNonFieldError(nonField);
      } else if (!hasVisibleFieldErrors) {
        setNonFieldError(getErrorMessage(error));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={`space-y-6 ${className}`}
    >
      {nonFieldError ? (
        <div
          className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
          role="alert"
        >
          <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>
          </svg>
          {nonFieldError}
        </div>
      ) : null}

      {/* ── Leave type ── */}
      <div className="space-y-2">
        <Label htmlFor="leaveTypeId" className="text-sm font-semibold">
          Leave type <span className="text-destructive">*</span>
        </Label>
        <Select
          value={formData.leaveTypeId || null}
          onValueChange={(value) => handleChange("leaveTypeId", value ?? "")}
        >
          <SelectTrigger
            id="leaveTypeId"
            className="h-11"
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
          <p id="leaveTypeId-error" className="text-xs text-destructive" role="alert">
            {errors.leaveTypeId}
          </p>
        )}
      </div>

      {/* ── Reason category ── */}
      <div className="space-y-2">
        <Label htmlFor="reasonCategory" className="text-sm font-semibold">
          Reason category <span className="text-destructive">*</span>
        </Label>
        <Select
          value={formData.reasonCategory ?? undefined}
          onValueChange={(value) => handleChange("reasonCategory", value as string)}
        >
          <SelectTrigger id="reasonCategory" className="h-11">
            <SelectValue placeholder="Select reason category" />
          </SelectTrigger>
          <SelectContent>
            {REASON_CATEGORY_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* ── Dates ── */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="startDate" className="text-sm font-semibold">
            Start date <span className="text-destructive">*</span>
          </Label>
          <Input
            type="date"
            id="startDate"
            className="h-11"
            value={formData.startDate}
            onChange={(e) => handleChange("startDate", e.target.value)}
            aria-invalid={!!errors.startDate}
            aria-describedby={errors.startDate ? "startDate-error" : undefined}
          />
          {errors.startDate ? (
            <p id="startDate-error" className="text-xs text-destructive" role="alert">
              {errors.startDate}
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="endDate" className="text-sm font-semibold">
            End date <span className="text-destructive">*</span>
          </Label>
          <Input
            type="date"
            id="endDate"
            className="h-11"
            value={formData.endDate}
            disabled={formData.isHalfDay}
            onChange={(e) => handleChange("endDate", e.target.value)}
            aria-invalid={!!errors.endDate}
            aria-describedby={errors.endDate ? "endDate-error" : undefined}
            min={formData.startDate || undefined}
          />
          {errors.endDate ? (
            <p id="endDate-error" className="text-xs text-destructive" role="alert">
              {errors.endDate}
            </p>
          ) : null}
        </div>
      </div>

      {/* ── Half day ── */}
      <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 px-4 py-3">
        <input
          type="checkbox"
          id="isHalfDay"
          checked={formData.isHalfDay}
          onChange={(e) => handleChange("isHalfDay", e.target.checked)}
          className="h-4 w-4 rounded border-input accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <Label htmlFor="isHalfDay" className="cursor-pointer text-sm font-normal text-foreground">
          This is a half-day leave <span className="text-muted-foreground">(single day only)</span>
        </Label>
        {errors.isHalfDay ? (
          <p className="ml-auto text-xs text-destructive" role="alert">{errors.isHalfDay}</p>
        ) : null}
      </div>

      {/* ── Reason ── */}
      <div className="space-y-2">
        <Label htmlFor="reason" className="text-sm font-semibold">
          Reason <span className="text-destructive">*</span>{" "}
          <span className="text-xs font-normal text-muted-foreground">
            (min {policy.leave.reason_min_length} characters)
          </span>
        </Label>
        <Textarea
          id="reason"
          value={formData.reason}
          onChange={(e) => handleChange("reason", e.target.value)}
          placeholder={`Briefly explain the reason for your leave…`}
          rows={4}
          maxLength={CLIENT_POLICY.leave.reasonMaxLength}
          className="resize-none"
          aria-invalid={!!errors.reason}
          aria-describedby={errors.reason ? "reason-error" : undefined}
        />
        <div className="flex justify-between text-xs text-muted-foreground">
          <span id="reason-error" className={errors.reason ? "text-destructive" : undefined}>
            {errors.reason ?? ""}
          </span>
          <span>{formData.reason.length}/{CLIENT_POLICY.leave.reasonMaxLength}</span>
        </div>
      </div>

      {/* ── Policy note ── */}
      <div className="rounded-xl border border-border bg-muted/20 px-4 py-3 text-xs text-muted-foreground">
        Working days are calculated per calendar month based on company rules (
        {formatDayListLabel(policy.working_days)}, {formatDayListLabel(policy.weekly_off_days)} off).
        {policyLoading ? " Syncing latest policy…" : ""}
      </div>

      {/* ── Actions ── */}
      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        {onCancel ? (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={submitting}
            className="h-11 w-full sm:w-auto"
          >
            Cancel
          </Button>
        ) : null}
        <Button
          type="submit"
          disabled={submitting}
          className="h-11 w-full sm:w-auto px-8"
        >
          {submitting ? "Submitting…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

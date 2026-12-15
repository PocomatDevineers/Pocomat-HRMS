"use client";

import { useMemo, useState } from "react";
import { FileUp, X } from "lucide-react";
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
  onSubmit: (values: LeaveRequestFormValues, files: File[]) => Promise<void>;
  onCancel?: () => void;
  defaultValues?: Partial<LeaveRequestFormValues>;
  submitLabel?: string;
  className?: string;
}

const MAX_FILES = CLIENT_POLICY.leave.documentMaxFiles;
const MAX_BYTES = CLIENT_POLICY.leave.documentMaxBytes;
const MAX_MB = Math.round(MAX_BYTES / (1024 * 1024));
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

function isAcceptedDocumentFile(file: File): boolean {
  const mimeOk = (CLIENT_POLICY.leave.acceptedDocumentMimeTypes as readonly string[]).includes(file.type);
  if (mimeOk) return true;
  const lower = file.name.toLowerCase();
  return [".pdf", ".jpg", ".jpeg", ".png"].some((ext) => lower.endsWith(ext));
}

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
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState("");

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
    if (field === "reasonCategory" && fileError) {
      setFileError("");
    }
    if (nonFieldError) setNonFieldError("");
  };

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(e.target.files ?? []);
    e.target.value = "";
    setFileError("");
    if (incoming.length === 0) return;

    for (const f of incoming) {
      if (f.size <= 0) {
        setFileError(`${f.name} is empty.`);
        return;
      }
      if (f.size > MAX_BYTES) {
        setFileError(`${f.name} exceeds the ${MAX_MB} MB limit.`);
        return;
      }
      if (!isAcceptedDocumentFile(f)) {
        setFileError(`${f.name} must be a PDF, JPG, or PNG file.`);
        return;
      }
    }

    const combined = [...files, ...incoming].slice(0, MAX_FILES);
    if (files.length + incoming.length > MAX_FILES) {
      setFileError(`Maximum ${MAX_FILES} proof documents per request.`);
    }
    setFiles(combined);
  };

  const proofRequired = policy.leave.proof_required_categories.includes(
    formData.reasonCategory.toLowerCase(),
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    setErrors({});
    setNonFieldError("");
    setFileError("");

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

    if (proofRequired && files.length === 0) {
      setFileError(
        formData.reasonCategory === "sick"
          ? "Please attach a medical bill or doctor's reference as proof."
          : "Please attach a hotel bill dated the same day as the leave request.",
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(result.data, files);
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
          value={formData.reasonCategory}
          onValueChange={(value) => handleChange("reasonCategory", value)}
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

      {/* ── Proof documents ── */}
      <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-sm font-semibold">
            Proof documents{" "}
            {proofRequired ? (
              <span className="text-destructive">*</span>
            ) : (
              <span className="font-normal text-muted-foreground">(optional)</span>
            )}
          </Label>
          <span className="text-xs text-muted-foreground">PDF, JPG, PNG · max {MAX_MB} MB</span>
        </div>

        {formData.reasonCategory === "travel" ? (
          <p className="text-xs text-amber-700 dark:text-amber-300">
            {policy.leave.travel_proof_window_days === 0
              ? "Requires a hotel bill dated the same day as the leave request."
              : `Requires a hotel bill uploaded within ${policy.leave.travel_proof_window_days} day(s).`}
          </p>
        ) : formData.reasonCategory === "sick" ? (
          <p className="text-xs text-muted-foreground">
            Requires a medical bill or a doctor&apos;s reference as proof.
          </p>
        ) : null}

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium hover:bg-muted transition-colors">
          <FileUp className="h-3.5 w-3.5" />
          Attach files ({files.length}/{MAX_FILES})
          <input
            id="proofFiles"
            type="file"
            accept={CLIENT_POLICY.leave.acceptedDocumentExtensions}
            multiple
            className="hidden"
            onChange={handleFilesSelected}
          />
        </label>

        {fileError ? (
          <p className="text-xs text-destructive" role="alert">{fileError}</p>
        ) : null}

        {files.length > 0 ? (
          <ul className="space-y-1">
            {files.map((f, idx) => (
              <li
                key={`${f.name}-${idx}`}
                className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
              >
                <span className="truncate">{f.name}</span>
                <button
                  type="button"
                  onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                  className="ml-2 text-muted-foreground hover:text-destructive"
                  aria-label={`Remove ${f.name}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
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

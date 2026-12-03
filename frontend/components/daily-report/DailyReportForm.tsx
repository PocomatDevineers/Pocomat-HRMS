"use client";

import { useState, useEffect } from "react";
import { CalendarDays, CircleAlert, FileText, FolderKanban, ListTodo, Send } from "lucide-react";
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
import { getReportBackfillMinDate } from "@/lib/dailyReportRules";
import { getBusinessTodayIso } from "@/lib/dates";
import { CLIENT_POLICY } from "@/lib/policy";
import type { CreateReportPayload, ReportOption } from "@/types/dailyReport";

interface Props {
  projects: ReportOption[];
  tasks: ReportOption[]; // MOCK ONLY: backend doesn't support tasks yet
  defaultValues?: Partial<CreateReportPayload>;
  onSubmit: (values: CreateReportPayload) => Promise<void>;
  onCancel?: () => void;
  submitting?: boolean;
  error?: string | null;
  /** In edit mode the immutable date / status controls are hidden. */
  mode?: "create" | "edit";
}

const MAX_LENGTH = CLIENT_POLICY.dailyReport.maxContentLength;

/** Create / edit form for a daily report. */
export function DailyReportForm({
  projects,
  tasks,
  defaultValues,
  onSubmit,
  onCancel,
  submitting = false,
  error,
  mode = "create",
}: Props) {
  const { policy } = usePolicy();
  const isEdit = mode === "edit";
  const businessToday = getBusinessTodayIso(policy.business_timezone);
  const minReportDate = getReportBackfillMinDate(
    businessToday,
    policy.daily_reports.backfill_window_days,
  );
  const editCutoffDays = policy.daily_reports.edit_cutoff_days;
  const [reportDate, setReportDate] = useState(defaultValues?.reportDate ?? businessToday);
  const [content, setContent] = useState(defaultValues?.content ?? "");
  const [projectId, setProjectId] = useState(defaultValues?.projectId ?? "");
  const [taskId, setTaskId] = useState(defaultValues?.taskId ?? ""); // MOCK ONLY
  const [status, setStatus] = useState<"draft" | "submitted">(defaultValues?.status ?? "draft");
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Reset task when project changes
  useEffect(() => {
    if (!projectId) {
      setTaskId("");
    }
  }, [projectId]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;

    const next: Record<string, string> = {};
    if (!isEdit && !reportDate) {
      next.reportDate = "Choose the date this report is for.";
    }
    if (!content.trim()) next.content = "Please describe what you worked on.";
    else if (content.trim().length > MAX_LENGTH) next.content = `Keep your report under ${MAX_LENGTH} characters.`;
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    await onSubmit({
      reportDate,
      content: content.trim(),
      projectId: projectId || null,
      taskId: taskId || null, // MOCK ONLY
      status,
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/10 p-3 text-sm text-destructive">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="rounded-xl border border-border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
        Submit before {CLIENT_POLICY.dailyReport.deadlineLabel} for that day. Reports can be edited
        on the report date and for {editCutoffDays} {editCutoffDays === 1 ? "day" : "days"} after;
        locked read-only afterward.
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {!isEdit && (
          <div className="space-y-2">
            <Label htmlFor="report-date">
              Report date <span className="text-destructive">*</span>
            </Label>
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="report-date"
                type="date"
                value={reportDate}
                min={minReportDate}
                max={businessToday}
                onChange={(e) => {
                  setReportDate(e.target.value);
                  setErrors((prev) => ({ ...prev, reportDate: "" }));
                }}
                className="h-11 pl-9 sm:h-10"
                aria-invalid={Boolean(errors.reportDate)}
              />
            </div>
            {errors.reportDate && (
              <p className="text-xs text-destructive" role="alert">
                {errors.reportDate}
              </p>
            )}
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="report-project">Project (optional)</Label>
          <div className="relative">
            <FolderKanban className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Select value={projectId || ""} onValueChange={(value) => setProjectId(value ?? "")}>
              <SelectTrigger id="report-project" className="h-11 pl-9 sm:h-10">
                <SelectValue placeholder="No project" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">No project</SelectItem>
                {projects.map((project) => (
                  <SelectItem key={project.id} value={project.id}>
                    {project.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p className="text-xs text-muted-foreground">Only projects you are an active member of.</p>
        </div>

        {tasks.length > 0 && (
          <div className="space-y-2">
            <Label htmlFor="report-task">Task (optional)</Label>
            <div className="relative">
              <ListTodo className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Select
                value={taskId || ""}
                onValueChange={(value) => setTaskId(value ?? "")}
                disabled={!projectId}
              >
                <SelectTrigger id="report-task" className="h-11 pl-9 sm:h-10">
                  <SelectValue placeholder={projectId ? "No task" : "Select project first"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">No task</SelectItem>
                  {tasks.map((task) => (
                    <SelectItem key={task.id} value={task.id}>
                      {task.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground">
              {projectId ? "Link this report to a specific task." : "Select a project to see available tasks."}
            </p>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="report-content">
            What did you work on? <span className="text-destructive">*</span>
          </Label>
          <span className="text-xs text-muted-foreground">
            {content.length}/{MAX_LENGTH}
          </span>
        </div>
        <Textarea
          id="report-content"
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            setErrors((prev) => ({ ...prev, content: "" }));
          }}
          placeholder="Summarize your progress, blockers and next steps..."
          rows={7}
          maxLength={MAX_LENGTH}
          className="min-h-40 resize-y bg-background"
          aria-invalid={Boolean(errors.content)}
        />
        {errors.content && (
          <p className="text-xs text-destructive" role="alert">
            {errors.content}
          </p>
        )}
      </div>

      {!isEdit && (
      <div className="rounded-xl border border-border bg-muted/40 p-4">
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
          <FileText className="h-4 w-4 text-primary" />
          Save options
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setStatus("draft")}
            className={`rounded-xl border p-3 text-left transition-colors ${
              status === "draft"
                ? "border-primary bg-secondary/70 ring-2 ring-primary/20"
                : "border-border bg-card hover:border-primary/40"
            }`}
          >
            <p className="text-sm font-semibold text-foreground">Save as draft</p>
            <p className="mt-0.5 text-xs text-muted-foreground">You can submit it later.</p>
          </button>
          <button
            type="button"
            onClick={() => setStatus("submitted")}
            className={`rounded-xl border p-3 text-left transition-colors ${
              status === "submitted"
                ? "border-primary bg-secondary/70 ring-2 ring-primary/20"
                : "border-border bg-card hover:border-primary/40"
            }`}
          >
            <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Send className="h-3.5 w-3.5 text-primary" />
              Submit for review
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">Notifies your reviewer right away.</p>
          </button>
        </div>
      </div>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={submitting} className="h-11 sm:h-10">
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={submitting} className="h-11 sm:h-10">
          {submitting
            ? "Saving..."
            : isEdit
              ? "Save changes"
              : status === "submitted"
                ? "Submit report"
                : "Save draft"}
        </Button>
      </div>
    </form>
  );
}

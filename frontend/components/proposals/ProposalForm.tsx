"use client";

import { useState } from "react";
import { Calendar, CircleAlert, FileText, Lightbulb, Target, Timer, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toIsoDate } from "@/lib/dates";
import type { CreateProposalPayload } from "@/types/proposal";

interface Props {
  onSubmit: (values: CreateProposalPayload) => Promise<void>;
  onCancel?: () => void;
  submitting?: boolean;
  error?: string | null;
}

const MAX_TITLE = 160;
const MAX_DESC = 1000;
const MAX_GOALS = 500;

export function ProposalForm({ onSubmit, onCancel, submitting = false, error }: Props) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [goals, setGoals] = useState("");
  const [estimatedStartDate, setEstimatedStartDate] = useState("");
  const [estimatedDuration, setEstimatedDuration] = useState("");
  const [skillsInput, setSkillsInput] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting) return;

    const next: Record<string, string> = {};
    if (!title.trim()) next.title = "Title is required.";
    else if (title.length > MAX_TITLE) next.title = `Title must be ${MAX_TITLE} characters or less.`;

    if (!description.trim()) next.description = "Description is required.";
    else if (description.length > MAX_DESC)
      next.description = `Description must be ${MAX_DESC} characters or less.`;

    if (!goals.trim()) next.goals = "Goals are required.";
    else if (goals.length > MAX_GOALS) next.goals = `Goals must be ${MAX_GOALS} characters or less.`;

    if (!estimatedDuration.trim()) next.estimatedDuration = "Estimated duration is required.";

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const skills = skillsInput
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    await onSubmit({
      title: title.trim(),
      description: description.trim(),
      goals: goals.trim(),
      estimatedStartDate: estimatedStartDate || null,
      estimatedDuration: estimatedDuration.trim(),
      requiredSkills: skills,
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

      <div className="space-y-2">
        <Label htmlFor="proposal-title">
          Project Title <span className="text-destructive">*</span>
        </Label>
        <div className="relative">
          <Lightbulb className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="proposal-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setErrors((prev) => ({ ...prev, title: "" }));
            }}
            placeholder="e.g., Employee Self-Service Portal"
            maxLength={MAX_TITLE}
            className="h-11 pl-9 sm:h-10"
            aria-invalid={Boolean(errors.title)}
          />
        </div>
        <div className="flex justify-between text-xs text-muted-foreground">
          {errors.title ? (
            <p className="text-destructive" role="alert">
              {errors.title}
            </p>
          ) : (
            <span>Give your project idea a clear, descriptive name</span>
          )}
          <span>
            {title.length}/{MAX_TITLE}
          </span>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="proposal-description">
          Description <span className="text-destructive">*</span>
        </Label>
        <Textarea
          id="proposal-description"
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            setErrors((prev) => ({ ...prev, description: "" }));
          }}
          placeholder="Describe what you want to build, the problem it solves, and who will benefit from it..."
          rows={5}
          maxLength={MAX_DESC}
          className="min-h-32 resize-y"
          aria-invalid={Boolean(errors.description)}
        />
        <div className="flex justify-between text-xs text-muted-foreground">
          {errors.description ? (
            <p className="text-destructive" role="alert">
              {errors.description}
            </p>
          ) : (
            <span>Provide details about your project idea</span>
          )}
          <span>
            {description.length}/{MAX_DESC}
          </span>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="proposal-goals">
          Goals & Expected Outcomes <span className="text-destructive">*</span>
        </Label>
        <div className="relative">
          <Target className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Textarea
            id="proposal-goals"
            value={goals}
            onChange={(e) => {
              setGoals(e.target.value);
              setErrors((prev) => ({ ...prev, goals: "" }));
            }}
            placeholder="e.g., Reduce HR workload by 40%, improve employee satisfaction, provide 24/7 access to information"
            rows={3}
            maxLength={MAX_GOALS}
            className="min-h-24 resize-y pl-9"
            aria-invalid={Boolean(errors.goals)}
          />
        </div>
        <div className="flex justify-between text-xs text-muted-foreground">
          {errors.goals ? (
            <p className="text-destructive" role="alert">
              {errors.goals}
            </p>
          ) : (
            <span>What are the measurable goals and benefits?</span>
          )}
          <span>
            {goals.length}/{MAX_GOALS}
          </span>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="proposal-start-date">Estimated Start Date (optional)</Label>
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="proposal-start-date"
              type="date"
              value={estimatedStartDate}
              min={toIsoDate(new Date())}
              onChange={(e) => setEstimatedStartDate(e.target.value)}
              className="h-11 pl-9 sm:h-10"
            />
          </div>
          <p className="text-xs text-muted-foreground">When could this project begin?</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="proposal-duration">
            Estimated Duration <span className="text-destructive">*</span>
          </Label>
          <div className="relative">
            <Timer className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="proposal-duration"
              type="text"
              value={estimatedDuration}
              onChange={(e) => {
                setEstimatedDuration(e.target.value);
                setErrors((prev) => ({ ...prev, estimatedDuration: "" }));
              }}
              placeholder="e.g., 3 months, 6 weeks"
              className="h-11 pl-9 sm:h-10"
              aria-invalid={Boolean(errors.estimatedDuration)}
            />
          </div>
          {errors.estimatedDuration ? (
            <p className="text-xs text-destructive" role="alert">
              {errors.estimatedDuration}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">How long will this take?</p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="proposal-skills">Required Skills (optional)</Label>
        <div className="relative">
          <Wrench className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="proposal-skills"
            type="text"
            value={skillsInput}
            onChange={(e) => setSkillsInput(e.target.value)}
            placeholder="e.g., React, Node.js, PostgreSQL"
            className="h-11 pl-9 sm:h-10"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Comma-separated list of technical skills or expertise needed
        </p>
      </div>

      <div className="rounded-xl border border-primary/20 bg-secondary/40 p-4">
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground">
          <FileText className="h-4 w-4 text-primary" />
          What happens next?
        </p>
        <ul className="space-y-1 text-sm text-muted-foreground">
          <li className="flex items-start gap-2">
            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            <span>Your proposal will be reviewed by department managers and admins</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            <span>Approved proposals may become official projects</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            <span>You'll be notified of the decision with feedback</span>
          </li>
        </ul>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={submitting}
            className="h-11 sm:h-10"
          >
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={submitting} className="h-11 sm:h-10">
          {submitting ? "Submitting..." : "Submit Proposal"}
        </Button>
      </div>
    </form>
  );
}

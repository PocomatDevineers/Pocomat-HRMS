"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { projectService } from "@/services/projectService";
import type { CreateGoalPayload, UpdateGoalPayload, Goal, GoalCategory, GoalStatus } from "@/types/goal";
import type { Project } from "@/types/project";

interface Props {
  goal?: Goal; // If provided, edit mode; otherwise create mode
  onSubmit: (payload: CreateGoalPayload | UpdateGoalPayload) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
}

export function GoalForm({ goal, onSubmit, onCancel, submitLabel = "Create Goal" }: Props) {
  const isEdit = !!goal;

  // Form state
  const [title, setTitle] = useState(goal?.title || "");
  const [description, setDescription] = useState(goal?.description || "");
  const [category, setCategory] = useState<GoalCategory>(goal?.category || "individual");
  const [status, setStatus] = useState<GoalStatus>(goal?.status || "draft");
  const [startDate, setStartDate] = useState(goal?.start_date || "");
  const [targetDate, setTargetDate] = useState(goal?.target_date || "");
  const [projectId, setProjectId] = useState(goal?.project?.id || "");

  // Projects
  const [projects, setProjects] = useState<Project[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);

  // Submission state
  const [submitting, setSubmitting] = useState(false);

  // Load projects
  useEffect(() => {
    async function loadProjects() {
      try {
        const data = await projectService.getMyProjects({ status: "active" });
        setProjects(data.results);
      } catch (err) {
        console.error("Failed to load projects:", err);
      } finally {
        setLoadingProjects(false);
      }
    }
    loadProjects();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);

    try {
      const payload: CreateGoalPayload | UpdateGoalPayload = {
        title,
        description,
        category,
        status,
        start_date: startDate,
        target_date: targetDate,
        project_id: projectId || null,
      };
      await onSubmit(payload);
    } catch (err) {
      // Error handled by parent
    } finally {
      setSubmitting(false);
    }
  }

  const categories: Array<{ value: GoalCategory; label: string }> = [
    { value: "individual", label: "Individual Goal" },
    { value: "team", label: "Team Goal" },
    { value: "department", label: "Department Goal" },
    { value: "company", label: "Company Goal" },
  ];

  const statuses: Array<{ value: GoalStatus; label: string }> = [
    { value: "draft", label: "Draft" },
    { value: "active", label: "Active" },
    { value: "completed", label: "Completed" },
    { value: "cancelled", label: "Cancelled" },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Title */}
      <div className="space-y-2">
        <Label htmlFor="title">
          Goal Title <span className="text-destructive">*</span>
        </Label>
        <Input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Enter goal title"
          required
          disabled={submitting}
        />
      </div>

      {/* Description */}
      <div className="space-y-2">
        <Label htmlFor="description">
          Description <span className="text-destructive">*</span>
        </Label>
        <Textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe what you want to achieve"
          rows={4}
          required
          disabled={submitting}
        />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        {/* Category */}
        <div className="space-y-2">
          <Label htmlFor="category">Category</Label>
          <Select value={category} onValueChange={(v) => v && setCategory(v as GoalCategory)}>
            <SelectTrigger id="category" disabled={submitting}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c.value} value={c.value}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Status */}
        {isEdit && (
          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <Select value={status} onValueChange={(v) => v && setStatus(v as GoalStatus)}>
              <SelectTrigger id="status" disabled={submitting}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statuses.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Project */}
        <div className="space-y-2">
          <Label htmlFor="project">Link to Project (Optional)</Label>
          <Select value={projectId} onValueChange={(v) => setProjectId(v || "")}>
            <SelectTrigger id="project" disabled={submitting || loadingProjects}>
              <SelectValue placeholder="No project" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">No Project</SelectItem>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Start Date */}
        <div className="space-y-2">
          <Label htmlFor="start_date">
            Start Date <span className="text-destructive">*</span>
          </Label>
          <Input
            id="start_date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            required
            disabled={submitting}
          />
        </div>

        {/* Target Date */}
        <div className="space-y-2">
          <Label htmlFor="target_date">
            Target Date <span className="text-destructive">*</span>
          </Label>
          <Input
            id="target_date"
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            required
            disabled={submitting}
            min={startDate}
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3 justify-end pt-4 border-t">
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={!title.trim() || !description.trim() || submitting}>
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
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
import { departmentService } from "@/services/departmentService";
import type { Department } from "@/types/department";
import type {
  CreateProjectPayload,
  Project,
  ProjectStatus,
  UpdateProjectPayload,
} from "@/types/project";

interface Props {
  project?: Project; // If provided, edit mode; otherwise create mode
  onSubmit: (payload: CreateProjectPayload | UpdateProjectPayload) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
}

const NO_DEPARTMENT = "none";

const STATUS_ITEMS: Array<{ value: ProjectStatus; label: string }> = [
  { value: "planning", label: "Planning" },
  { value: "active", label: "Active" },
  { value: "on_hold", label: "On Hold" },
  { value: "completed", label: "Completed" },
  { value: "archived", label: "Archived" },
];

export function ProjectForm({ project, onSubmit, onCancel, submitLabel = "Create Project" }: Props) {
  const [name, setName] = useState(project?.name || "");
  const [description, setDescription] = useState(project?.description || "");
  const [status, setStatus] = useState<ProjectStatus>(project?.status || "planning");
  const [startDate, setStartDate] = useState(project?.start_date || "");
  const [endDate, setEndDate] = useState(project?.end_date || "");
  const [departmentId, setDepartmentId] = useState(project?.department?.id || NO_DEPARTMENT);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [loadingDepartments, setLoadingDepartments] = useState(true);
  const [departmentError, setDepartmentError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function loadDepartments() {
      try {
        const data = await departmentService.getDepartments();
        setDepartments(data.results.filter((d) => d.is_active));
      } catch (err) {
        console.error("Failed to load departments:", err);
        setDepartmentError(true);
      } finally {
        setLoadingDepartments(false);
      }
    }
    loadDepartments();
  }, []);

  // Base UI needs items so the closed dropdown shows the label
  const departmentItems = [
    { value: NO_DEPARTMENT, label: "No Department" },
    ...departments.map((d) => ({ value: d.id, label: d.name })),
  ];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);

    try {
      await onSubmit({
        name,
        description,
        status,
        start_date: startDate || undefined,
        end_date: endDate || null,
        department_id: departmentId === NO_DEPARTMENT ? null : departmentId,
      });
    } catch {
      // Error handled by parent
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="name">
          Project Name <span className="text-destructive">*</span>
        </Label>
        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Enter project name"
          required
          disabled={submitting}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe the project goals and scope"
          rows={4}
          disabled={submitting}
        />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="status">Status</Label>
          <Select
            items={STATUS_ITEMS}
            value={status}
            onValueChange={(v) => v && setStatus(v as ProjectStatus)}
          >
            <SelectTrigger id="status" className="w-full" disabled={submitting}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_ITEMS.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="department">Department</Label>
          <Select
            items={departmentItems}
            value={departmentId}
            onValueChange={(v) => v && setDepartmentId(v)}
          >
            <SelectTrigger
              id="department"
              className="w-full"
              disabled={submitting || loadingDepartments}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {departmentItems.map((d) => (
                <SelectItem key={d.value} value={d.value}>
                  {d.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {departmentError && (
            <p className="text-sm text-destructive" role="alert">
              Couldn&apos;t load departments.
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="start_date">Start Date</Label>
          <Input
            id="start_date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            disabled={submitting}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="end_date">End Date</Label>
          <Input
            id="end_date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            disabled={submitting}
            min={startDate}
          />
        </div>
      </div>

      <div className="flex justify-end gap-3 border-t pt-4">
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting || !name.trim()}>
          {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
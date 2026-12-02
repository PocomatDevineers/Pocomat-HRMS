"use client";

import { Calendar, FileText, Filter, FolderKanban, ListTodo, X } from "lucide-react";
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
import type { ReportListParams, ReportOption } from "@/types/dailyReport";

interface Props {
  filters: ReportListParams;
  projects: ReportOption[];
  tasks: ReportOption[];
  onChange: (filters: ReportListParams) => void;
  onReset: () => void;
}

export function WorkHistoryFilters({ filters, projects, tasks, onChange, onReset }: Props) {
  const hasFilters =
    filters.status ||
    filters.reviewStatus ||
    filters.project ||
    filters.task ||
    filters.dateFrom ||
    filters.dateTo;

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Filter className="h-4 w-4 text-primary" />
          Filters
        </div>
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onReset}
            className="h-7 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="mr-1 h-3 w-3" />
            Clear all
          </Button>
        )}
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="filter-status" className="text-xs">
            Status
          </Label>
          <div className="relative">
            <FileText className="pointer-events-none absolute left-3 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Select
              value={filters.status ?? ""}
              onValueChange={(value) => onChange({ ...filters, status: value as ReportListParams["status"] })}
            >
              <SelectTrigger id="filter-status" className="h-9 pl-9 text-sm">
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="submitted">Submitted</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="filter-review" className="text-xs">
            Review Status
          </Label>
          <div className="relative">
            <FileText className="pointer-events-none absolute left-3 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Select
              value={filters.reviewStatus ?? ""}
              onValueChange={(value) =>
                onChange({ ...filters, reviewStatus: value as ReportListParams["reviewStatus"] })
              }
            >
              <SelectTrigger id="filter-review" className="h-9 pl-9 text-sm">
                <SelectValue placeholder="All" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="needs_changes">Needs Changes</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="filter-project" className="text-xs">
            Project
          </Label>
          <div className="relative">
            <FolderKanban className="pointer-events-none absolute left-3 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Select
              value={filters.project ?? ""}
              onValueChange={(value) => onChange({ ...filters, project: value || undefined, task: undefined })}
            >
              <SelectTrigger id="filter-project" className="h-9 pl-9 text-sm">
                <SelectValue placeholder="All projects" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All projects</SelectItem>
                {projects.map((project) => (
                  <SelectItem key={project.id} value={project.id}>
                    {project.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="filter-task" className="text-xs">
            Task
          </Label>
          <div className="relative">
            <ListTodo className="pointer-events-none absolute left-3 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Select
              value={filters.task ?? ""}
              onValueChange={(value) => onChange({ ...filters, task: value || undefined })}
              disabled={!filters.project}
            >
              <SelectTrigger id="filter-task" className="h-9 pl-9 text-sm">
                <SelectValue placeholder={filters.project ? "All tasks" : "Select project first"} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All tasks</SelectItem>
                {tasks.map((task) => (
                  <SelectItem key={task.id} value={task.id}>
                    {task.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="filter-date-from" className="text-xs">
            Date From
          </Label>
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="filter-date-from"
              type="date"
              value={filters.dateFrom ?? ""}
              onChange={(e) => onChange({ ...filters, dateFrom: e.target.value || undefined })}
              className="h-9 pl-9 text-sm"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="filter-date-to" className="text-xs">
            Date To
          </Label>
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="filter-date-to"
              type="date"
              value={filters.dateTo ?? ""}
              onChange={(e) => onChange({ ...filters, dateTo: e.target.value || undefined })}
              className="h-9 pl-9 text-sm"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

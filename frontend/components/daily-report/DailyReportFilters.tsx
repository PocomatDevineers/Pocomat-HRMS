"use client";

import { useState } from "react";
import { Filter, RotateCcw, Search, X } from "lucide-react";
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
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { ReportListParams } from "@/types/dailyReport";

interface Props {
  filters: ReportListParams;
  onChange: (next: ReportListParams) => void;
  onReset: () => void;
  showPerson?: boolean;
  className?: string;
}

function FilterFields({ filters, onChange, onReset, showPerson }: Omit<Props, "className">) {
  const active = Boolean(
    filters.status ||
      filters.reviewStatus ||
      filters.dateFrom ||
      filters.dateTo ||
      filters.person ||
      filters.search,
  );

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={filters.search ?? ""}
          onChange={(e) => onChange({ ...filters, search: e.target.value })}
          placeholder="Search reports, people or projects..."
          className="h-10 pl-9"
          aria-label="Search reports"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>Report status</Label>
          <Select
            value={filters.status || ""}
            onValueChange={(value) =>
              onChange({ ...filters, status: (value || "") as ReportListParams["status"] })
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All statuses</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="submitted">Submitted</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Review status</Label>
          <Select
            value={filters.reviewStatus || ""}
            onValueChange={(value) =>
              onChange({
                ...filters,
                reviewStatus: (value || "") as ReportListParams["reviewStatus"],
              })
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="All reviews" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All reviews</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="needs_changes">Needs changes</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="report-date-from">From date</Label>
          <Input
            id="report-date-from"
            type="date"
            value={filters.dateFrom ?? ""}
            onChange={(e) => onChange({ ...filters, dateFrom: e.target.value })}
            className="h-10"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="report-date-to">To date</Label>
          <Input
            id="report-date-to"
            type="date"
            value={filters.dateTo ?? ""}
            onChange={(e) => onChange({ ...filters, dateTo: e.target.value })}
            className="h-10"
            min={filters.dateFrom || undefined}
          />
        </div>
      </div>

      {showPerson && (
        <div className="space-y-1.5">
          <Label htmlFor="report-person">Author ID</Label>
          <Input
            id="report-person"
            value={filters.person ?? ""}
            onChange={(e) => onChange({ ...filters, person: e.target.value })}
            placeholder="Filter by author UUID"
            className="h-10"
          />
        </div>
      )}

      {active && (
        <Button type="button" variant="outline" size="sm" onClick={onReset} className="w-full">
          <RotateCcw className="mr-2 h-4 w-4" />
          Clear filters
        </Button>
      )}
    </div>
  );
}

/** Responsive filters: inline card on desktop, bottom sheet on phones. */
export function DailyReportFilters({
  filters,
  onChange,
  onReset,
  showPerson = false,
  className = "",
}: Props) {
  const [open, setOpen] = useState(false);
  const activeCount = [
    filters.status,
    filters.reviewStatus,
    filters.dateFrom,
    filters.dateTo,
    filters.person,
    filters.search,
  ].filter(Boolean).length;

  return (
    <>
      <div className={`hidden rounded-xl border border-border bg-card p-4 shadow-sm lg:block ${className}`}>
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Filter className="h-4 w-4 text-primary" />
            Filters
          </div>
          {activeCount > 0 && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
              {activeCount} active
            </span>
          )}
        </div>
        <FilterFields
          filters={filters}
          onChange={onChange}
          onReset={onReset}
          showPerson={showPerson}
        />
      </div>

      <div className={`lg:hidden ${className}`}>
        <Button
          type="button"
          variant="outline"
          onClick={() => setOpen(true)}
          className="w-full justify-center"
        >
          <Filter className="mr-2 h-4 w-4" />
          Filters
          {activeCount > 0 && (
            <span className="ml-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">
              {activeCount}
            </span>
          )}
        </Button>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="bottom" className="max-h-[88dvh] rounded-t-2xl">
            <SheetHeader>
              <SheetTitle>Filter reports</SheetTitle>
            </SheetHeader>
            <div className="mt-2 overflow-y-auto px-4 pb-6">
              <FilterFields
                filters={filters}
                onChange={onChange}
                onReset={onReset}
                showPerson={showPerson}
              />
              <Button type="button" className="mt-4 w-full" onClick={() => setOpen(false)}>
                <X className="mr-2 h-4 w-4" />
                Done
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}

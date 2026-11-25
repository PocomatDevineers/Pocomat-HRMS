"use client";

import { useState } from "react";
import { Filter, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { getLeaveYears } from "@/lib/dates";
import type { LeaveStatus, LeaveType } from "@/types/leave";

interface FilterValues {
  status?: LeaveStatus;
  leaveTypeId?: string;
  year?: number;
  from?: string;
  to?: string;
  search?: string; // Client-side search (not sent to server)
}

export type { FilterValues };

interface LeaveFiltersProps {
  filters: FilterValues;
  onFiltersChange: (filters: FilterValues) => void;
  leaveTypes?: LeaveType[];
  showYearFilter?: boolean;
  showDateRangeFilter?: boolean;
  showSearchFilter?: boolean;
  className?: string;
}

interface FilterContentProps {
  filters: FilterValues;
  onFiltersChange: (filters: FilterValues) => void;
  leaveTypes: LeaveType[];
  years: number[];
  statusOptions: LeaveStatus[];
  showYearFilter: boolean;
  showDateRangeFilter: boolean;
  showSearchFilter: boolean;
  hasActiveFilters: boolean;
  clearFilters: () => void;
}

function FilterContent({
  filters,
  onFiltersChange,
  leaveTypes,
  years,
  statusOptions,
  showYearFilter,
  showDateRangeFilter,
  showSearchFilter,
  hasActiveFilters,
  clearFilters,
}: FilterContentProps) {
  return (
    <div className="space-y-4">
      {/* Status */}
      <div className="space-y-2">
        <Label htmlFor="status-filter">Status</Label>
        <Select
          value={filters.status || ""}
          onValueChange={(value) =>
            onFiltersChange({ ...filters, status: value as LeaveStatus || undefined })
          }
        >
          <SelectTrigger id="status-filter">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All statuses</SelectItem>
            {statusOptions.map((status) => (
              <SelectItem key={status} value={status}>
                {status}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Leave Type */}
      {leaveTypes.length > 0 && (
        <div className="space-y-2">
          <Label htmlFor="type-filter">Leave Type</Label>
          <Select
            value={filters.leaveTypeId || ""}
            onValueChange={(value) =>
              onFiltersChange({ ...filters, leaveTypeId: value || undefined })
            }
          >
            <SelectTrigger id="type-filter">
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All types</SelectItem>
              {leaveTypes.map((type) => (
                <SelectItem key={type.id} value={type.id}>
                  {type.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Year */}
      {showYearFilter && (
        <div className="space-y-2">
          <Label htmlFor="year-filter">Year</Label>
          <Select
            value={filters.year?.toString() || ""}
            onValueChange={(value) =>
              onFiltersChange({ ...filters, year: value ? Number(value) : undefined })
            }
          >
            <SelectTrigger id="year-filter">
              <SelectValue placeholder="All years" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All years</SelectItem>
              {years.map((year) => (
                <SelectItem key={year} value={year.toString()}>
                  {year}-{year + 1}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Date Range */}
      {showDateRangeFilter && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="from-filter">From Date</Label>
            <Input
              type="date"
              id="from-filter"
              value={filters.from || ""}
              onChange={(e) =>
                onFiltersChange({ ...filters, from: e.target.value || undefined })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="to-filter">To Date</Label>
            <Input
              type="date"
              id="to-filter"
              value={filters.to || ""}
              onChange={(e) =>
                onFiltersChange({ ...filters, to: e.target.value || undefined })
              }
            />
          </div>
        </div>
      )}

      {/* Search (client-side) */}
      {showSearchFilter && (
        <div className="space-y-2">
          <Label htmlFor="search-filter">Search (this page)</Label>
          <Input
            type="search"
            id="search-filter"
            placeholder="Employee name or ID..."
            value={filters.search || ""}
            onChange={(e) =>
              onFiltersChange({ ...filters, search: e.target.value || undefined })
            }
          />
          <p className="text-xs text-muted-foreground">
            Searches loaded results only
          </p>
        </div>
      )}

      {/* Clear filters */}
      {hasActiveFilters && (
        <Button
          variant="outline"
          size="sm"
          onClick={clearFilters}
          className="w-full"
        >
          <X className="mr-2 h-4 w-4" />
          Clear Filters
        </Button>
      )}
    </div>
  );
}

/**
 * Filters for leave requests list.
 * Responsive: inline grid from md, bottom sheet below md.
 * Search filter is client-side only (server doesn't support search).
 */
export function LeaveFilters({
  filters,
  onFiltersChange,
  leaveTypes = [],
  showYearFilter = true,
  showDateRangeFilter = false,
  showSearchFilter = false,
  className = "",
}: LeaveFiltersProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const years = getLeaveYears();
  const statusOptions: LeaveStatus[] = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"];

  const hasActiveFilters =
    filters.status || filters.leaveTypeId || filters.year || filters.from || filters.to;

  const clearFilters = () => {
    onFiltersChange({});
  };

  return (
    <>
      {/* Desktop: inline filters (from md) */}
      <div className={`hidden md:block ${className}`}>
        <div className="rounded-lg border bg-card p-4">
          <FilterContent
            filters={filters}
            onFiltersChange={onFiltersChange}
            leaveTypes={leaveTypes}
            years={years}
            statusOptions={statusOptions}
            showYearFilter={showYearFilter}
            showDateRangeFilter={showDateRangeFilter}
            showSearchFilter={showSearchFilter}
            hasActiveFilters={!!hasActiveFilters}
            clearFilters={clearFilters}
          />
        </div>
      </div>

      {/* Mobile: filter button + bottom sheet (below md) */}
      <div className={`md:hidden ${className}`}>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setMobileOpen(true)}
          className="w-full"
        >
          <Filter className="mr-2 h-4 w-4" />
          Filters
          {hasActiveFilters && (
            <span className="ml-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
              {Object.values(filters).filter(Boolean).length}
            </span>
          )}
        </Button>

        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="bottom" className="max-h-[85dvh]">
            <SheetHeader>
              <SheetTitle>Filters</SheetTitle>
            </SheetHeader>
            <div className="mt-4 overflow-y-auto">
              <FilterContent
                filters={filters}
                onFiltersChange={onFiltersChange}
                leaveTypes={leaveTypes}
                years={years}
                statusOptions={statusOptions}
                showYearFilter={showYearFilter}
                showDateRangeFilter={showDateRangeFilter}
                showSearchFilter={showSearchFilter}
                hasActiveFilters={!!hasActiveFilters}
                clearFilters={clearFilters}
              />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}

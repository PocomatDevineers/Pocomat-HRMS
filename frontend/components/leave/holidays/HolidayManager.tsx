"use client";

import { useState } from "react";
import { Plus, Trash2, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { formatDate } from "@/lib/dates";
import type { Holiday } from "@/types/leave";

interface HolidayManagerProps {
  holidays: Holiday[];
  onAdd: (holiday: { date: string; name: string }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  canManage: boolean; // Only admins can add/delete
  className?: string;
}

/**
 * Component for displaying and managing holidays.
 * - Everyone can view
 * - Only admins can add/delete (no edit - delete and re-add instead)
 * - Sorted by date (newest first)
 * - Add dialog with date and name fields
 */
export function HolidayManager({
  holidays,
  onAdd,
  onDelete,
  canManage,
  className = "",
}: HolidayManagerProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({ date: "", name: "" });
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Sort holidays by date (descending)
  const sortedHolidays = [...holidays].sort((a, b) => b.date.localeCompare(a.date));

  const handleAdd = async () => {
    setFormError("");

    if (!formData.date || !formData.name.trim()) {
      setFormError("Both date and name are required");
      return;
    }

    setSubmitting(true);
    try {
      await onAdd(formData);
      setFormData({ date: "", name: "" });
      setDialogOpen(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Failed to add holiday");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this holiday?")) {
      return;
    }

    setDeletingId(id);
    try {
      await onDelete(id);
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to delete holiday");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className={className}>
      {/* Header with Add button */}
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-foreground md:text-lg">Holidays</h3>
          <p className="text-sm text-muted-foreground">
            {holidays.length} {holidays.length === 1 ? "holiday" : "holidays"} defined
          </p>
        </div>
        {canManage && (
          <Button size="sm" onClick={() => setDialogOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Holiday
          </Button>
        )}
      </div>

      {/* Holidays list */}
      {sortedHolidays.length === 0 ? (
        <EmptyState
          icon={Calendar}
          message="No holidays defined"
          description="Holidays will appear here once added"
        />
      ) : (
        <div className="space-y-2">
          {sortedHolidays.map((holiday) => (
            <div
              key={holiday.id}
              className="flex items-center justify-between gap-3 rounded-lg border bg-card p-3 hover:bg-muted/30"
            >
              <div className="min-w-0 flex-1">
                <div className="font-medium text-foreground">{holiday.name}</div>
                <div className="text-sm text-muted-foreground">
                  {formatDate(holiday.date, "EEEE, MMM d, yyyy")}
                </div>
              </div>
              {canManage && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => handleDelete(holiday.id)}
                  disabled={deletingId === holiday.id}
                  aria-label="Delete holiday"
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add Holiday Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Holiday</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {formError && (
              <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">
                {formError}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="holiday-date">
                Date <span className="text-destructive">*</span>
              </Label>
              <Input
                type="date"
                id="holiday-date"
                value={formData.date}
                onChange={(e) => {
                  setFormData({ ...formData, date: e.target.value });
                  if (formError) setFormError("");
                }}
                disabled={submitting}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="holiday-name">
                Name <span className="text-destructive">*</span>
              </Label>
              <Input
                type="text"
                id="holiday-name"
                placeholder="e.g., New Year's Day"
                value={formData.name}
                onChange={(e) => {
                  setFormData({ ...formData, name: e.target.value });
                  if (formError) setFormError("");
                }}
                maxLength={100}
                disabled={submitting}
              />
            </div>

            <div className="text-sm text-muted-foreground">
              Note: There is no edit option. To modify, delete and re-add.
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDialogOpen(false);
                setFormData({ date: "", name: "" });
                setFormError("");
              }}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button onClick={handleAdd} disabled={submitting}>
              {submitting ? "Adding..." : "Add Holiday"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

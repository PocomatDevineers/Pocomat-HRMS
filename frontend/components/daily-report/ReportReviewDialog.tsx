"use client";

import { useState } from "react";
import { CheckCircle2, CircleAlert, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { DailyReport, CreateReviewPayload } from "@/types/dailyReport";

interface Props {
  report: DailyReport | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (id: string, payload: CreateReviewPayload) => Promise<void>;
}

/** Review dialog used by admins / managers to approve or request changes. */
export function ReportReviewDialog({ report, open, onOpenChange, onSubmit }: Props) {
  const [status, setStatus] = useState<CreateReviewPayload["status"]>("approved");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!report) return null;

  async function handleSubmit() {
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(report!.id, { status, comment: comment.trim() });
      setComment("");
      setStatus("approved");
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the review. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Review daily report</DialogTitle>
          <DialogDescription>
            {report.author.fullName} · {report.reportDate}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-muted/40 p-3">
            <p className="line-clamp-3 text-sm text-muted-foreground">{report.content}</p>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-sm text-destructive">
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-2">
            <Label>Decision</Label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setStatus("approved")}
                className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition-colors ${
                  status === "approved"
                    ? "border-primary bg-secondary text-primary ring-2 ring-primary/20"
                    : "border-border bg-card text-muted-foreground hover:border-primary/40"
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                Approve
              </button>
              <button
                type="button"
                onClick={() => setStatus("needs_changes")}
                className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition-colors ${
                  status === "needs_changes"
                    ? "border-destructive bg-destructive/10 text-destructive ring-2 ring-destructive/20"
                    : "border-border bg-card text-muted-foreground hover:border-destructive/40"
                }`}
              >
                <CircleAlert className="h-4 w-4" />
                Needs changes
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="review-comment">
              Comment <span className="text-xs font-normal text-muted-foreground">(optional)</span>
            </Label>
            <div className="relative">
              <MessageSquare className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Textarea
                id="review-comment"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Add feedback for the author..."
                rows={3}
                maxLength={1000}
                className="pl-9"
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? "Saving..." : "Submit review"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { LeaveStatusBadge } from "@/components/leave/LeaveStatusBadge";
import { formatRange } from "@/lib/dates";
import { Check, X } from "lucide-react";
import type { LeaveRequest } from "@/types/leave";

interface ReviewPanelProps {
  request: LeaveRequest;
  onApprove: (comment: string) => Promise<void>;
  onReject: (comment: string) => Promise<void>;
  onCancel?: () => void;
  className?: string;
}

/**
 * Panel for approving or rejecting a leave request with optional comment.
 * Used in admin/manager approval workflows.
 * Comment is optional for approval, required for rejection.
 */
export function ReviewPanel({
  request,
  onApprove,
  onReject,
  onCancel,
  className = "",
}: ReviewPanelProps) {
  const [comment, setComment] = useState("");
  const [action, setAction] = useState<"approve" | "reject" | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleApprove = async () => {
    setAction("approve");
    setError("");
    setSubmitting(true);
    try {
      await onApprove(comment);
      // Success - parent handles navigation/reload
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to approve request");
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!comment.trim()) {
      setError("Please provide a reason for rejection");
      return;
    }
    setAction("reject");
    setError("");
    setSubmitting(true);
    try {
      await onReject(comment);
      // Success - parent handles navigation/reload
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reject request");
      setSubmitting(false);
    }
  };

  return (
    <div className={`space-y-4 rounded-lg border bg-card p-4 md:p-6 ${className}`}>
      <div>
        <h3 className="text-base font-semibold text-foreground md:text-lg">Review Request</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Approve or reject this leave request
        </p>
      </div>

      <Separator />

      {/* Request summary */}
      <div className="space-y-2 rounded-lg bg-muted/30 p-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-medium text-foreground">{request.leaveType.name}</div>
            <div className="text-sm text-muted-foreground">
              {request.requester.fullName} • {request.requester.employeeId}
            </div>
          </div>
          <LeaveStatusBadge status={request.status} />
        </div>
        <div className="text-sm text-foreground">
          {formatRange(request.startDate, request.endDate)} •{" "}
          {request.daysCount} {request.daysCount === 1 ? "day" : "days"}
          {request.isHalfDay && " (half day)"}
        </div>
        {request.reason && (
          <div className="text-sm text-muted-foreground">
            <span className="font-medium">Reason: </span>
            {request.reason}
          </div>
        )}
      </div>

      {/* Comment field */}
      <div className="space-y-2">
        <Label htmlFor="review-comment">
          Comment {action === "reject" && <span className="text-destructive">*</span>}
        </Label>
        <Textarea
          id="review-comment"
          value={comment}
          onChange={(e) => {
            setComment(e.target.value);
            if (error) setError("");
          }}
          placeholder={
            action === "reject"
              ? "Provide reason for rejection (required)..."
              : "Add optional remarks (optional)..."
          }
          rows={4}
          maxLength={500}
          disabled={submitting}
        />
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>{error && <span className="text-destructive">{error}</span>}</span>
          <span>{comment.length}/500</span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button
            variant="outline"
            onClick={onCancel}
            disabled={submitting}
            className="sm:order-1"
          >
            Cancel
          </Button>
        )}
        <Button
          variant="destructive"
          onClick={handleReject}
          disabled={submitting}
          className="sm:order-2"
        >
          {submitting && action === "reject" ? (
            "Rejecting..."
          ) : (
            <>
              <X className="mr-2 h-4 w-4" />
              Reject
            </>
          )}
        </Button>
        <Button
          variant="default"
          onClick={handleApprove}
          disabled={submitting}
          className="sm:order-3"
        >
          {submitting && action === "approve" ? (
            "Approving..."
          ) : (
            <>
              <Check className="mr-2 h-4 w-4" />
              Approve
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

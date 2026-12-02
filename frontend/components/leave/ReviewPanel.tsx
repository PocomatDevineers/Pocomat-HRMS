"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import { LeaveStatusBadge } from "@/components/leave/LeaveStatusBadge";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { canUseApproverArea } from "@/lib/access";
import { formatRange } from "@/lib/dates";
import { canDecideHint } from "@/lib/leaveRules";
import { leaveService } from "@/services/leaveService";
import type { LeaveRequest } from "@/types/leave";

interface ReviewPanelProps {
  request: LeaveRequest;
  /** Called with the refreshed request after a successful decision (and after a 409 conflict). */
  onUpdate?: (updated?: LeaveRequest) => void;
  className?: string;
}

const MIN_REJECT_LENGTH = 3;
const MAX_COMMENT_LENGTH = 500;

type Pending = "approve" | "reject" | null;

/**
 * Approve or reject a pending leave request.
 * - Approval comment is optional; rejection requires one.
 * - Both actions go through a confirmation dialog.
 * - Actions are hidden when the decision is not possible (already decided, your own request);
 *   these are UX hints only, the backend is the authority and answers 403 or 409.
 */
export function ReviewPanel({ request, onUpdate, className = "" }: ReviewPanelProps) {
  const user = getCurrentUser()

  const [comment, setComment] = useState("");
  const [pending, setPending] = useState<Pending>(null); // which confirm dialog is open
  const [fieldError, setFieldError] = useState("");

  const canDecide = canDecideHint(request, user);
  const missingRequiredProof = request.proofRequired && !request.hasProof;

  const isOwnRequest = !!user && request.requester.id === user.id;
  const isDecided = request.status !== "PENDING";

  const trimmed = comment.trim();

  const openReject = () => {
    if (trimmed.length < MIN_REJECT_LENGTH) {
      setFieldError(`Please give a reason for rejection (at least ${MIN_REJECT_LENGTH} characters).`);
      return;
    }
    setFieldError("");
    setPending("reject");
  };

  const openApprove = () => {
    setFieldError("");
    setPending("approve");
  };

  // Runs inside ConfirmDialog: if it throws, the dialog stays open and shows the message
  const confirm = async () => {
    try {
      const updated =
        pending === "approve"
          ? await leaveService.approve(request.id, trimmed)
          : await leaveService.reject(request.id, trimmed);

      toast.success(pending === "approve" ? "Request approved" : "Request rejected");
      setComment("");
      setPending(null);
      onUpdate?.(updated);
    } catch (e) {
      // 409 means someone else already decided (or the balance is insufficient).
      // Refresh so the page shows the current status, then let the dialog show the message.
      if (typeof e === "object" && e !== null && "status" in e && (e as { status: number }).status === 409) {
        onUpdate?.();
      }
      throw new Error(e instanceof Error ? e.message : "Couldn't save your decision.");
    }
  };

  return (
    <div className={`space-y-4 rounded-xl border bg-card p-4 md:p-6 ${className}`}>
      <div>
        <h3 className="text-base font-semibold text-foreground md:text-lg">Review request</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {canDecide ? "Approve or reject this leave request." : "Request summary."}
        </p>
      </div>

      <Separator />

      {/* Summary */}
      <div className="space-y-2 rounded-lg bg-muted/30 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-medium text-foreground">{request.leaveType.name}</div>
            <div className="wrap-break-word text-sm text-muted-foreground">
              {request.requester.fullName} • {request.requester.employeeId}
            </div>
          </div>
          <LeaveStatusBadge status={request.status} />
        </div>
        <div className="text-sm text-foreground">
          {formatRange(request.startDate, request.endDate)} • {request.daysCount}{" "}
          {request.daysCount === 1 ? "day" : "days"}
          {request.isHalfDay && " (half day)"}
        </div>
        {request.reason && (
          <div className="wrap-break-word text-sm text-muted-foreground">
            <span className="font-medium">Reason: </span>
            {request.reason}
          </div>
        )}
      </div>

      {/* Not decidable: explain why instead of showing dead buttons */}
      {!canDecide && (
        <p className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground" role="status">
          {isDecided
            ? `This request is already ${request.status.toLowerCase()}.`
            : isOwnRequest
              ? "You cannot decide on your own request. Another HR administrator must review it."
              : "Only HR administrators can approve or reject leave requests (managers have read-only access)."}
        </p>
      )}

      {canDecide && missingRequiredProof && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          This {request.reasonCategory} leave requires a proof document before it can be approved. You may still reject it.
        </p>
      )}

      {canDecide && (
        <>
          <div className="space-y-2">
            <Label htmlFor="review-comment">
              Comment <span className="font-normal text-muted-foreground">(required to reject)</span>
            </Label>
            <Textarea
              id="review-comment"
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                if (fieldError) setFieldError("");
              }}
              placeholder="Add remarks for the employee"
              rows={4}
              maxLength={MAX_COMMENT_LENGTH}
              aria-invalid={!!fieldError}
              aria-describedby={fieldError ? "review-comment-error" : undefined}
            />
            <div className="flex justify-between gap-2 text-xs text-muted-foreground">
              <span id="review-comment-error" className="text-destructive" role="alert">
                {fieldError}
              </span>
              <span className="shrink-0">
                {comment.length}/{MAX_COMMENT_LENGTH}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="destructive"
              onClick={openReject}
              className="h-11 w-full sm:w-auto md:h-9"
            >
              <X className="mr-2 h-4 w-4" />
              Reject
            </Button>
            <Button
              type="button"
              onClick={openApprove}
              disabled={missingRequiredProof}
              className="h-11 w-full sm:w-auto md:h-9"
            >
              <Check className="mr-2 h-4 w-4" />
              Approve
            </Button>
          </div>
        </>
      )}

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={pending === "approve" ? "Approve this request?" : "Reject this request?"}
        description={
          pending === "approve"
            ? `${request.requester.fullName}'s ${request.leaveType.name} (${request.daysCount} ${
                request.daysCount === 1 ? "day" : "days"
              }) will be approved.`
            : `${request.requester.fullName} will see your reason for rejecting this request.`
        }
        confirmLabel={pending === "approve" ? "Approve" : "Reject"}
        variant={pending === "reject" ? "destructive" : "default"}
        onConfirm={confirm}
      />
    </div>
  );
}
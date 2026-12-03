"use client";

import { useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import { LeaveStatusBadge } from "@/components/leave/LeaveStatusBadge";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { notifyLeaveBalanceChanged } from "@/hooks/useMyBalance";
import { usePolicy } from "@/hooks/usePolicy";
import { getCurrentUser } from "@/lib/auth";
import { formatDateTimeInTimezone, formatRange } from "@/lib/dates";
import { getErrorMessage } from "@/lib/errorHelpers";
import { canDecideHint, getCancelDisabledReason } from "@/lib/leaveRules";
import { leaveService } from "@/services/leaveService";
import type { LeaveRequest } from "@/types/leave";

interface ReviewPanelProps {
  request: LeaveRequest;
  /** Called with the refreshed request after a successful decision or revert (and after a 409 conflict). */
  onUpdate?: (updated?: LeaveRequest) => void;
  className?: string;
}

const MAX_COMMENT_LENGTH = 500;

type Pending = "approve" | "reject" | "revert" | null;

/**
 * Approve or reject a pending leave request (Admin only, non-self), or
 * revert an approved leave request within the 24-hour revert window.
 * These are UX hints only; the backend is the authority and returns 403 or 409.
 */
export function ReviewPanel({ request, onUpdate, className = "" }: ReviewPanelProps) {
  const user = useCurrentUser() ?? getCurrentUser();
  const { policy } = usePolicy();

  const [comment, setComment] = useState("");
  const [pending, setPending] = useState<Pending>(null);

  const canDecide = canDecideHint(request, user);
  const canRevert = request.status === "APPROVED" && Boolean(request.canRevert);
  const revertDeadline = request.revertDeadlineAt;
  const revertDisabledReason =
    request.status === "APPROVED"
      ? getCancelDisabledReason(request, user, policy.leave.revert_window_hours)
      : "";
  const missingRequiredProof = request.proofRequired && !request.hasProof;

  const isOwnRequest = !!user && request.requester.id === user.id;
  const isDecided = request.status !== "PENDING";

  const trimmed = comment.trim();

  // Runs inside ConfirmDialog: if it throws, the dialog stays open and shows the message
  const confirm = async () => {
    try {
      if (pending === "revert") {
        const updated = await leaveService.cancelRequest(request.id, trimmed || undefined);
        toast.success("Leave approval reverted");
        setComment("");
        setPending(null);
        notifyLeaveBalanceChanged();
        onUpdate?.(updated);
        return;
      }

      const updated =
        pending === "approve"
          ? await leaveService.approve(request.id, trimmed)
          : await leaveService.reject(request.id, trimmed);

      toast.success(pending === "approve" ? "Request approved" : "Request rejected");
      setComment("");
      setPending(null);
      notifyLeaveBalanceChanged();
      onUpdate?.(updated);
    } catch (e) {
      if (
        typeof e === "object" &&
        e !== null &&
        "status" in e &&
        (e as { status: number }).status === 409
      ) {
        onUpdate?.();
      }
      throw new Error(getErrorMessage(e));
    }
  };

  return (
    <div className={`space-y-4 rounded-xl border bg-card p-4 md:p-6 ${className}`}>
      <div>
        <h3 className="text-base font-semibold text-foreground md:text-lg">Review request</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {canDecide
            ? "Approve or reject this leave request."
            : canRevert
              ? `Approved leave can be reverted within ${policy.leave.revert_window_hours} hours.`
              : "Request summary."}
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

      {/* Not decidable and not revertible */}
      {!canDecide && !canRevert && (
        <p className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground" role="status">
          {isDecided
            ? revertDisabledReason || `This request is already ${request.status.toLowerCase()}.`
            : isOwnRequest
              ? "You cannot decide on your own request. Another HR administrator must review it."
              : "Only HR administrators can approve or reject leave requests (managers have read-only access)."}
        </p>
      )}

      {canDecide && missingRequiredProof && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          This {request.reasonCategory} leave requires a proof document before it can be approved.
          You may still reject it.
        </p>
      )}

      {canDecide && (
        <>
          <div className="space-y-2">
            <Label htmlFor="review-comment">
              Comment <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Textarea
              id="review-comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Add remarks for the employee"
              rows={4}
              maxLength={MAX_COMMENT_LENGTH}
            />
            <div className="flex justify-end text-xs text-muted-foreground">
              <span>
                {comment.length}/{MAX_COMMENT_LENGTH}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="destructive"
              onClick={() => setPending("reject")}
              className="h-11 w-full sm:w-auto md:h-9"
            >
              <X className="mr-2 h-4 w-4" />
              Reject
            </Button>
            <Button
              type="button"
              onClick={() => setPending("approve")}
              disabled={missingRequiredProof}
              className="h-11 w-full sm:w-auto md:h-9"
            >
              <Check className="mr-2 h-4 w-4" />
              Approve
            </Button>
          </div>
        </>
      )}

      {canRevert && (
        <>
          {revertDeadline ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
              Revert window open until{" "}
              {formatDateTimeInTimezone(revertDeadline, policy.business_timezone)} (
              {policy.leave.revert_window_hours}h from approval).
            </p>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="revert-reason">
              Revert reason <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Textarea
              id="revert-reason"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Reason for reverting this approval"
              rows={3}
              maxLength={MAX_COMMENT_LENGTH}
            />
          </div>
          <Button
            type="button"
            variant="destructive"
            onClick={() => setPending("revert")}
            className="h-11 w-full md:h-9"
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Revert Approval
          </Button>
        </>
      )}

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
        title={
          pending === "approve"
            ? "Approve this request?"
            : pending === "reject"
              ? "Reject this request?"
              : "Revert approved leave?"
        }
        description={
          pending === "approve"
            ? `${request.requester.fullName}'s ${request.leaveType.name} (${request.daysCount} ${
                request.daysCount === 1 ? "day" : "days"
              }) will be approved.`
            : pending === "reject"
              ? `${request.requester.fullName} will see your decision on this request.`
              : `This will revert ${request.requester.fullName}'s approved ${request.leaveType.name} leave and restore their balance.`
        }
        confirmLabel={
          pending === "approve" ? "Approve" : pending === "reject" ? "Reject" : "Revert Approval"
        }
        variant={pending === "approve" ? "default" : "destructive"}
        onConfirm={confirm}
      />
    </div>
  );
}

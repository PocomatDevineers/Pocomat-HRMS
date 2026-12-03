"use client";

import { Calendar, User, FileText } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { LeaveStatusBadge } from "@/components/leave/LeaveStatusBadge";
import { LeaveTimeline } from "@/components/leave/LeaveTimeline";
import { usePolicy } from "@/hooks/usePolicy";
import { formatDate, formatDateTimeInTimezone, formatRange } from "@/lib/dates";
import {
  canCancelHint,
  canDecideHint,
  formatReasonCategory,
  getCancelDisabledReason,
  getDecideDisabledReason,
} from "@/lib/leaveRules";
import type { LeaveRequest } from "@/types/leave";
import type { SessionUser } from "@/types/auth";

interface LeaveDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request: LeaveRequest | null;
  currentUser: SessionUser;
  onCancel?: (request: LeaveRequest) => void;
  onApprove?: (request: LeaveRequest) => void;
  onReject?: (request: LeaveRequest) => void;
}

/**
 * Dialog showing full details of a leave request with timeline and actions.
 * Actions (cancel/approve/reject) are shown based on user permissions and request state.
 */
export function LeaveDetailsDialog({
  open,
  onOpenChange,
  request,
  currentUser,
  onCancel,
  onApprove,
  onReject,
}: LeaveDetailsDialogProps) {
  const { policy } = usePolicy();
  if (!request) return null;

  const canCancel = onCancel && canCancelHint(request, currentUser);
  const canRevert = onCancel && request.status === "APPROVED" && Boolean(request.canRevert);
  const canDecide = (onApprove || onReject) && canDecideHint(request, currentUser);
  const cancelReason =
    !canCancel && onCancel
      ? getCancelDisabledReason(request, currentUser, policy.leave.revert_window_hours)
      : "";
  const decideReason = !canDecide && (onApprove || onReject) ? getDecideDisabledReason(request, currentUser) : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <DialogTitle className="text-xl">{request.leaveType.name}</DialogTitle>
              <DialogDescription className="mt-1">
                Request ID: {request.id.slice(0, 8)}
              </DialogDescription>
            </div>
            <LeaveStatusBadge status={request.status} />
          </div>
        </DialogHeader>

        <div className="space-y-4">
          {/* Key details */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-center gap-2 text-sm">
              <User className="h-4 w-4 text-muted-foreground" />
              <div>
                <div className="font-medium text-foreground">{request.requester.fullName}</div>
                <div className="text-xs text-muted-foreground">{request.requester.employeeId}</div>
              </div>
            </div>

            <div className="flex items-center gap-2 text-sm">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <div>
                <div className="font-medium text-foreground">
                  {formatRange(request.startDate, request.endDate)}
                </div>
                <div className="text-xs text-muted-foreground">
                  {request.daysCount} {request.daysCount === 1 ? "day" : "days"}
                  {request.isHalfDay && " (half day)"}
                </div>
              </div>
            </div>
          </div>

          <Separator />

          {/* Reason */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-sm font-medium text-foreground">
              <span className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted-foreground" />
                Reason
              </span>
              <span className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                {formatReasonCategory(request.reasonCategory)}
              </span>
            </div>
            {request.reason && (
              <div className="rounded-lg bg-muted/50 p-3 text-sm text-foreground">
                {request.reason}
              </div>
            )}
          </div>

          {/* Applied date */}
          <div className="text-sm text-muted-foreground">
            Applied on {formatDate(request.createdAt, "MMM d, yyyy 'at' h:mm a")}
          </div>

          {canRevert && request.revertDeadlineAt && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
              Approved leave can be reverted until{" "}
              {formatDateTimeInTimezone(request.revertDeadlineAt, policy.business_timezone)}.
            </div>
          )}

          <Separator />

          {/* Timeline */}
          <div className="space-y-2">
            <h3 className="text-sm font-medium text-foreground">History</h3>
            <LeaveTimeline request={request} />
          </div>

          {/* Action hints (why buttons are disabled) */}
          {(cancelReason || decideReason) && (
            <>
              <Separator />
              <div className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
                {cancelReason || decideReason}
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {canCancel && onCancel && (
            <Button variant="outline" onClick={() => onCancel(request)}>
              {canRevert ? "Revert Leave" : "Cancel Request"}
            </Button>
          )}
          {canDecide && onReject && (
            <Button variant="destructive" onClick={() => onReject(request)}>
              Reject
            </Button>
          )}
          {canDecide && onApprove && (
            <Button variant="default" onClick={() => onApprove(request)}>
              Approve
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

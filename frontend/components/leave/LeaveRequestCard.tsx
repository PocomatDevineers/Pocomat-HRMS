"use client";

import { Calendar, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { LeaveStatusBadge } from "@/components/leave/LeaveStatusBadge";
import { formatRange } from "@/lib/dates";
import type { LeaveRequest } from "@/types/leave";

interface LeaveRequestCardProps {
  request: LeaveRequest;
  onView?: (request: LeaveRequest) => void;
  onCancel?: (request: LeaveRequest) => void;
  onApprove?: (request: LeaveRequest) => void;
  onReject?: (request: LeaveRequest) => void;
  showActions?: boolean;
  className?: string;
}

/**
 * Mobile-friendly card view for leave requests.
 * Used below md breakpoint as an alternative to the table view.
 */
export function LeaveRequestCard({
  request,
  onView,
  onCancel,
  onApprove,
  onReject,
  showActions = true,
  className = "",
}: LeaveRequestCardProps) {
  return (
    <Card className={className}>
      <CardContent className="p-4">
        <div className="space-y-3">
          {/* Header: Leave type + Status */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="font-medium text-foreground">{request.leaveType.name}</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {request.isHalfDay && "Half day • "}
                {request.daysCount} {request.daysCount === 1 ? "day" : "days"}
              </p>
            </div>
            <LeaveStatusBadge status={request.status} />
          </div>

          <Separator />

          {/* Date range */}
          <div className="flex items-center gap-2 text-sm">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <span className="text-foreground">
              {formatRange(request.startDate, request.endDate)}
            </span>
          </div>

          {/* Requester (if viewing team requests) */}
          {request.requester && (
            <div className="flex items-center gap-2 text-sm">
              <User className="h-4 w-4 text-muted-foreground" />
              <span className="text-foreground">{request.requester.fullName}</span>
            </div>
          )}

          {/* Reason (if present) */}
          {request.reason && (
            <div className="text-sm text-muted-foreground">
              <span className="font-medium">Reason: </span>
              {request.reason.length > 60
                ? `${request.reason.slice(0, 60)}...`
                : request.reason}
            </div>
          )}

          {/* Latest remarks (if present) */}
          {request.latestRemarks && (
            <div className="rounded-md bg-muted/50 p-2 text-sm text-muted-foreground">
              <span className="font-medium">Remarks: </span>
              {request.latestRemarks}
            </div>
          )}

          {/* Actions */}
          {showActions && (
            <div className="flex flex-wrap gap-2 pt-1">
              {onView && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onView(request)}
                  className="flex-1"
                >
                  View
                </Button>
              )}
              {onCancel && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onCancel(request)}
                  className="flex-1"
                >
                  Cancel
                </Button>
              )}
              {onApprove && (
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => onApprove(request)}
                  className="flex-1"
                >
                  Approve
                </Button>
              )}
              {onReject && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => onReject(request)}
                  className="flex-1"
                >
                  Reject
                </Button>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

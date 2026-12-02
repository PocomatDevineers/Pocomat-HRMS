"use client";

import { Button } from "@/components/ui/button";
import { LeaveStatusBadge } from "@/components/leave/LeaveStatusBadge";
import { LeaveRequestCard } from "@/components/leave/LeaveRequestCard";
import { formatDate, formatRange } from "@/lib/dates";
import type { LeaveRequest } from "@/types/leave";

interface LeaveRequestTableProps {
  requests: LeaveRequest[];
  onView?: (request: LeaveRequest) => void;
  onCancel?: (request: LeaveRequest) => void;
  onApprove?: (request: LeaveRequest) => void;
  onReject?: (request: LeaveRequest) => void;
  showRequester?: boolean; // Show requester column (for team/admin view)
  className?: string;
}

/**
 * Table displaying leave requests.
 * Switches to card view below md breakpoint for mobile responsiveness.
 * Actions are conditionally rendered based on props.
 */
export function LeaveRequestTable({
  requests,
  onView,
  onCancel,
  onApprove,
  onReject,
  showRequester = false,
  className = "",
}: LeaveRequestTableProps) {
  const hasActions = !!(onView || onCancel || onApprove || onReject);

  if (requests.length === 0) {
    return null; // Parent should show EmptyState
  }

  return (
    <>
      {/* Desktop table (from md breakpoint) */}
      <div className={`hidden overflow-x-auto rounded-lg border md:block ${className}`}>
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr className="border-b">
              {showRequester && (
                <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                  Employee
                </th>
              )}
              <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                Leave Type
              </th>
              <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                Dates
              </th>
              <th className="px-4 py-3 text-center font-medium text-muted-foreground">
                Days
              </th>
              <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                Status
              </th>
              <th className="px-4 py-3 text-left font-medium text-muted-foreground">
                Applied On
              </th>
              {hasActions && (
                <th className="px-4 py-3 text-right font-medium text-muted-foreground">
                  Actions
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y">
            {requests.map((request) => (
              <tr key={request.id} className="hover:bg-muted/30">
                {showRequester && (
                  <td className="px-4 py-3">
                    <div>
                      <div className="font-medium text-foreground">
                        {request.requester.fullName}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {request.requester.employeeId}
                      </div>
                    </div>
                  </td>
                )}
                <td className="px-4 py-3">
                  <div className="font-medium text-foreground">
                    {request.leaveType.name}
                  </div>
                  {request.isHalfDay && (
                    <div className="text-xs text-muted-foreground">Half day</div>
                  )}
                </td>
                <td className="px-4 py-3 text-foreground">
                  {formatRange(request.startDate, request.endDate, "MMM d")}
                </td>
                <td className="px-4 py-3 text-center font-medium text-foreground">
                  {request.daysCount}
                </td>
                <td className="px-4 py-3">
                  <LeaveStatusBadge status={request.status} />
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {formatDate(request.createdAt, "MMM d, yyyy")}
                </td>
                {hasActions && (
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      {onView && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onView(request)}
                        >
                          View
                        </Button>
                      )}
                      {onCancel && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onCancel(request)}
                        >
                          Cancel
                        </Button>
                      )}
                      {onApprove && (
                        <Button
                          variant="default"
                          size="sm"
                          onClick={() => onApprove(request)}
                        >
                          Approve
                        </Button>
                      )}
                      {onReject && (
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => onReject(request)}
                        >
                          Reject
                        </Button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile card view (below md breakpoint) */}
      <div className="space-y-3 md:hidden">
        {requests.map((request) => (
          <LeaveRequestCard
            key={request.id}
            request={request}
            onView={onView}
            onCancel={onCancel}
            onApprove={onApprove}
            onReject={onReject}
            showActions={hasActions}
          />
        ))}
      </div>
    </>
  );
}

"use client";

import { Check, X, XCircle } from "lucide-react";
import { formatDate } from "@/lib/dates";
import type { LeaveRequest } from "@/types/leave";

interface LeaveTimelineProps {
  request: LeaveRequest;
  className?: string;
}

/**
 * Timeline showing the history of a leave request:
 * - Created (always present)
 * - Decisions (approved/rejected) with decider info and comments
 * - Cancelled (if applicable)
 * 
 * Displays in reverse chronological order (newest first).
 */
export function LeaveTimeline({ request, className = "" }: LeaveTimelineProps) {
  const events = [];

  // Decisions (backend orders newest first)
  for (const decision of request.decisions) {
    events.push({
      type: decision.decision as "APPROVED" | "REJECTED",
      timestamp: decision.decidedAt,
      actor: decision.decider.fullName,
      comment: decision.comment,
    });
  }

  // Cancelled event (if status is CANCELLED and no corresponding decision)
  if (request.status === "CANCELLED") {
    const hasDecision = request.decisions.some((d) => d.decision === "CANCELLED");
    if (!hasDecision) {
      events.push({
        type: "CANCELLED" as const,
        timestamp: request.updatedAt,
        actor: request.requester.fullName,
        comment: undefined,
      });
    }
  }

  // Created event (always present)
  events.push({
    type: "CREATED" as const,
    timestamp: request.createdAt,
    actor: request.requester.fullName,
    comment: undefined,
  });

  return (
    <div className={`space-y-4 ${className}`}>
      {events.map((event, index) => {
        const isLast = index === events.length - 1;
        let icon: React.ReactNode;
        let iconBg: string;

        switch (event.type) {
          case "APPROVED":
            icon = <Check className="h-4 w-4" />;
            iconBg = "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300";
            break;
          case "REJECTED":
            icon = <X className="h-4 w-4" />;
            iconBg = "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300";
            break;
          case "CANCELLED":
            icon = <XCircle className="h-4 w-4" />;
            iconBg = "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300";
            break;
          case "CREATED":
            icon = <div className="h-2 w-2 rounded-full bg-current" />;
            iconBg = "bg-primary/10 text-primary";
            break;
        }

        return (
          <div key={index} className="flex gap-3">
            {/* Icon column */}
            <div className="relative flex flex-col items-center">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full ${iconBg}`}
              >
                {icon}
              </div>
              {!isLast && (
                <div className="mt-1 h-full w-px bg-border" />
              )}
            </div>

            {/* Content column */}
            <div className="flex-1 pb-4">
              <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-2">
                <span className="font-medium text-foreground">
                  {event.type === "CREATED"
                    ? "Created"
                    : event.type === "CANCELLED"
                      ? "Cancelled / Reverted"
                      : event.type.toLowerCase()}
                </span>
                {event.type !== "CANCELLED" && (
                  <span className="text-xs text-muted-foreground sm:text-sm">
                    by {event.actor}
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">
                {formatDate(event.timestamp, "MMM d, yyyy 'at' h:mm a")}
              </div>
              {event.comment && (
                <div className="mt-2 rounded-md bg-muted/50 p-2 text-sm text-muted-foreground">
                  {event.comment}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

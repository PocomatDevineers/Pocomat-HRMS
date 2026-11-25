import { Badge } from "@/components/ui/badge";
import { getStatusColor } from "@/lib/leaveRules";
import type { LeaveStatus } from "@/types/leave";

interface LeaveStatusBadgeProps {
  status: LeaveStatus;
  className?: string;
}

/**
 * Status badge for leave requests with semantic colors:
 * - PENDING: Amber (warning)
 * - APPROVED: Green (success)
 * - REJECTED: Red (error)
 * - CANCELLED: Gray (neutral)
 */
export function LeaveStatusBadge({ status, className = "" }: LeaveStatusBadgeProps) {
  return (
    <Badge className={`${getStatusColor(status)} ${className}`}>
      {status}
    </Badge>
  );
}

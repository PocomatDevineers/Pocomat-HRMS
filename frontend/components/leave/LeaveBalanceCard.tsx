"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import type { LeaveBalance } from "@/types/leave";

interface LeaveBalanceCardProps {
  balance: LeaveBalance;
  className?: string;
}

/**
 * Card displaying a single leave type balance with allocation, used, pending, and remaining days.
 * Shows paid/unpaid tag and a progress bar of used+pending against allocated.
 * Mobile-friendly with responsive layout.
 */
export function LeaveBalanceCard({ balance, className = "" }: LeaveBalanceCardProps) {
  const { leaveType, allocatedDays, usedDays, pendingDays, remainingDays } = balance;

  // Calculate progress bar segments
  const usedPercent = allocatedDays > 0 ? (usedDays / allocatedDays) * 100 : 0;
  const pendingPercent = allocatedDays > 0 ? (pendingDays / allocatedDays) * 100 : 0;
  const totalUsedPercent = Math.min(usedPercent + pendingPercent, 100);

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base md:text-lg">{leaveType.name}</CardTitle>
          <Badge variant={leaveType.isPaid ? "default" : "secondary"} className="shrink-0">
            {leaveType.isPaid ? "Paid" : "Unpaid"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {/* Remaining days (prominent) */}
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-muted-foreground">Remaining</span>
            <span className="text-2xl font-semibold text-primary md:text-3xl">
              {remainingDays}
              <span className="ml-1 text-sm font-normal text-muted-foreground">days</span>
            </span>
          </div>

          {/* Progress bar */}
          <div className="space-y-1.5">
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="flex h-full"
                style={{ width: `${totalUsedPercent}%` }}
              >
                <div
                  className="bg-primary"
                  style={{ width: usedPercent > 0 ? `${(usedPercent / totalUsedPercent) * 100}%` : "0%" }}
                />
                <div
                  className="bg-amber-500"
                  style={{ width: pendingPercent > 0 ? `${(pendingPercent / totalUsedPercent) * 100}%` : "0%" }}
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* Breakdown */}
          <div className="grid grid-cols-3 gap-3 text-center text-sm">
            <div>
              <div className="text-xs text-muted-foreground">Used</div>
              <div className="mt-1 font-medium text-foreground">{usedDays}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Pending</div>
              <div className="mt-1 font-medium text-amber-600 dark:text-amber-400">
                {pendingDays}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Allocated</div>
              <div className="mt-1 font-medium text-foreground">{allocatedDays}</div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

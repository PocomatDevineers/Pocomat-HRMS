"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { usePolicy } from "@/hooks/usePolicy";
import type { LeaveBalance } from "@/types/leave";

interface LeaveBalanceCardProps {
  balance: LeaveBalance;
  className?: string;
}

export function LeaveBalanceCard({ balance, className = "" }: LeaveBalanceCardProps) {
  const { policy } = usePolicy();
  const {
    leaveType,
    monthlyAllowance,
    allocatedDays,
    carriedInDays,
    usedDays,
    pendingDays,
    remainingDays,
  } = balance;

  const currentMonthDays =
    monthlyAllowance > 0
      ? monthlyAllowance
      : Math.max(0, allocatedDays - carriedInDays);
  const supportsCarryOver = Boolean(leaveType.carriesOver) || carriedInDays > 0;
  const policyTypeItem = policy.leave.monthly_allowance_by_type.find(
    (item) => item.code.toUpperCase() === leaveType.code.toUpperCase(),
  );
  const maxCarryDays =
    leaveType.carryOverMaxDays ??
    Number(policyTypeItem?.carry_over_max_days ?? policy.leave.casual_carry_over.max_days);

  const usedPercent = allocatedDays > 0 ? (usedDays / allocatedDays) * 100 : 0;
  const pendingPercent = allocatedDays > 0 ? (pendingDays / allocatedDays) * 100 : 0;
  const totalUsedPercent = Math.min(usedPercent + pendingPercent, 100);

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base md:text-lg">{leaveType.name}</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {supportsCarryOver
                ? `Carries over up to ${maxCarryDays} unused day${maxCarryDays === 1 ? "" : "s"} to next month`
                : "Renews monthly · no carry-over"}
            </p>
          </div>
          <Badge variant={leaveType.isPaid ? "default" : "secondary"} className="shrink-0">
            {leaveType.isPaid ? "Paid" : "Unpaid"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-muted-foreground">Remaining</span>
            <span className="text-2xl font-semibold text-primary md:text-3xl">
              {remainingDays}
              <span className="ml-1 text-sm font-normal text-muted-foreground">days</span>
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div className="flex h-full" style={{ width: `${totalUsedPercent}%` }}>
                <div
                  className="bg-primary"
                  style={{
                    width: usedPercent > 0 ? `${(usedPercent / totalUsedPercent) * 100}%` : "0%",
                  }}
                />
                <div
                  className="bg-amber-500"
                  style={{
                    width:
                      pendingPercent > 0 ? `${(pendingPercent / totalUsedPercent) * 100}%` : "0%",
                  }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/40 p-2.5 text-xs">
            <div>
              <span className="text-muted-foreground">This month: </span>
              <span className="font-semibold text-foreground">{currentMonthDays}d</span>
            </div>
            <div className="text-right">
              <span className="text-muted-foreground">Carried over: </span>
              <span className="font-semibold text-foreground">
                {supportsCarryOver ? `${carriedInDays}d` : "—"}
              </span>
            </div>
          </div>

          <Separator />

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

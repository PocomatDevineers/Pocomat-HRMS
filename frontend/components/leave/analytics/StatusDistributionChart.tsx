"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { StatusDistribution } from "@/lib/leaveAnalytics";
import { LeaveStatusBadge } from "../LeaveStatusBadge";

interface StatusDistributionChartProps {
  data: StatusDistribution[];
  className?: string;
}

/**
 * Donut-style distribution chart showing approved/rejected/pending/cancelled.
 * Stacked horizontal bar implementation.
 */
export function StatusDistributionChart({ data, className = "" }: StatusDistributionChartProps) {
  const total = data.reduce((sum, item) => sum + item.count, 0);

  if (total === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="text-base md:text-lg">Status Distribution</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No data available</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-base md:text-lg">Status Distribution</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Stacked bar */}
          <div className="flex h-6 overflow-hidden rounded-full bg-muted">
            {data.map((item) => {
              const percentage = (item.count / total) * 100;
              const colorMap = {
                APPROVED: "bg-green-500",
                REJECTED: "bg-red-500",
                PENDING: "bg-amber-500",
                CANCELLED: "bg-gray-400",
              };
              return (
                <div
                  key={item.status}
                  className={`${colorMap[item.status]} transition-all`}
                  style={{ width: `${percentage}%` }}
                  title={`${item.status}: ${item.count} (${item.percentage}%)`}
                />
              );
            })}
          </div>

          {/* Legend */}
          <div className="grid gap-3 sm:grid-cols-2">
            {data.map((item) => (
              <div key={item.status} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <LeaveStatusBadge status={item.status} />
                </div>
                <div className="text-sm font-medium text-foreground">
                  {item.count} <span className="text-xs text-muted-foreground">({item.percentage}%)</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

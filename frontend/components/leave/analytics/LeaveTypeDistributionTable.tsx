"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { LeaveTypeDistribution } from "@/lib/leaveAnalytics";

interface LeaveTypeDistributionTableProps {
  data: LeaveTypeDistribution[];
  className?: string;
}

/**
 * Table showing distribution by leave type (request count + total days).
 */
export function LeaveTypeDistributionTable({ data, className = "" }: LeaveTypeDistributionTableProps) {
  if (data.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="text-base md:text-lg">Leave Type Distribution</CardTitle>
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
        <CardTitle className="text-base md:text-lg">Leave Type Distribution</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="pb-3 text-left font-medium text-muted-foreground">Leave Type</th>
                <th className="pb-3 text-right font-medium text-muted-foreground">Requests</th>
                <th className="pb-3 text-right font-medium text-muted-foreground">Total Days</th>
              </tr>
            </thead>
            <tbody>
              {data.map((item) => (
                <tr key={item.leaveTypeId} className="border-b border-border last:border-0">
                  <td className="py-3 font-medium text-foreground">{item.leaveTypeName}</td>
                  <td className="py-3 text-right text-muted-foreground">{item.requestCount}</td>
                  <td className="py-3 text-right text-foreground">{item.totalDays}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

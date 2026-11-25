"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { MonthlyRequestCount } from "@/lib/leaveAnalytics";

interface MonthlyRequestsChartProps {
  data: MonthlyRequestCount[];
  year: number;
  className?: string;
}

/**
 * Bar chart showing requests per month.
 * Simple HTML/CSS implementation (no chart library).
 */
export function MonthlyRequestsChart({ data, year, className = "" }: MonthlyRequestsChartProps) {
  const maxCount = Math.max(...data.map((d) => d.count), 1);

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-base md:text-lg">Requests by Month ({year})</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {data.map((item) => {
            const percentage = (item.count / maxCount) * 100;
            return (
              <div key={item.monthNumber} className="flex items-center gap-3">
                <div className="w-8 shrink-0 text-xs font-medium text-muted-foreground">
                  {item.month}
                </div>
                <div className="relative h-8 flex-1 overflow-hidden rounded bg-muted">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${percentage}%` }}
                  />
                  {item.count > 0 && (
                    <div className="absolute inset-0 flex items-center px-2">
                      <span className="text-xs font-medium text-primary-foreground">
                        {item.count}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

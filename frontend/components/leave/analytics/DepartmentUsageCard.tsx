"use client";

import { useEffect, useState } from "react";
import { Building2, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { isMockMode } from "@/lib/auth";
import { analyticsService } from "@/services/analyticsService";
import type { DepartmentAnalyticsRow } from "@/types/analytics";

interface DepartmentUsageCardProps {
  dateFrom?: string;
  dateTo?: string;
  className?: string;
}

export function DepartmentUsageCard({
  dateFrom,
  dateTo,
  className = "",
}: DepartmentUsageCardProps) {
  const [rows, setRows] = useState<DepartmentAnalyticsRow[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isMockMode()) return;
    let active = true;
    setLoading(true);
    analyticsService
      .getDepartmentsAnalytics({ date_from: dateFrom, date_to: dateTo })
      .then((res) => {
        if (active) setRows(res.departments);
      })
      .catch(() => {
        if (active) setRows([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dateFrom, dateTo]);

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base md:text-lg">
          <Building2 className="h-5 w-5" />
          Department Usage
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No department analytics available for this period.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-xs font-semibold uppercase text-muted-foreground">
                  <th className="px-3 py-2 text-left">Department</th>
                  <th className="px-3 py-2 text-right">Headcount</th>
                  <th className="px-3 py-2 text-right">Leave Days</th>
                  <th className="px-3 py-2 text-right">Pending Leave</th>
                  <th className="px-3 py-2 text-right">Report Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((d) => (
                  <tr key={d.department_id}>
                    <td className="px-3 py-2.5 font-medium">
                      {d.name} <span className="text-xs text-muted-foreground">({d.code})</span>
                    </td>
                    <td className="px-3 py-2.5 text-right">{d.headcount}</td>
                    <td className="px-3 py-2.5 text-right">{d.leave_days_taken}</td>
                    <td className="px-3 py-2.5 text-right">{d.pending_leave_requests}</td>
                    <td className="px-3 py-2.5 text-right">
                      {Math.round(d.report_submission_rate * 100)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

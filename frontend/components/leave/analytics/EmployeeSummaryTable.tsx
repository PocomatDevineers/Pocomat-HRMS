"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { EmployeeSummary } from "@/lib/leaveAnalytics";
import { generateEmployeeSummaryCSV, downloadCSV } from "@/lib/leaveAnalytics";
import { Download } from "lucide-react";
import { useCallback } from "react";

interface EmployeeSummaryTableProps {
  data: EmployeeSummary[];
  year: number;
  className?: string;
}

/**
 * Employee summary table with CSV export.
 * Shows name, employee ID, requests, approved/pending days, rejected/cancelled counts.
 */
export function EmployeeSummaryTable({ data, year, className = "" }: EmployeeSummaryTableProps) {
  const handleExport = useCallback(() => {
    const csv = generateEmployeeSummaryCSV(data);
    downloadCSV(csv, `employee-leave-summary-${year}.csv`);
  }, [data, year]);

  if (data.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="text-base md:text-lg">Employee Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No data available</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="text-base md:text-lg">Employee Summary ({year})</CardTitle>
        <Button onClick={handleExport} variant="outline" size="sm" className="gap-2">
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="pb-3 text-left font-medium text-muted-foreground">Employee ID</th>
                <th className="pb-3 text-left font-medium text-muted-foreground">Name</th>
                <th className="pb-3 text-right font-medium text-muted-foreground">Requests</th>
                <th className="pb-3 text-right font-medium text-muted-foreground">Approved Days</th>
                <th className="pb-3 text-right font-medium text-muted-foreground">Pending Days</th>
                <th className="pb-3 text-right font-medium text-muted-foreground">Rejected</th>
                <th className="pb-3 text-right font-medium text-muted-foreground">Cancelled</th>
              </tr>
            </thead>
            <tbody>
              {data.map((employee) => (
                <tr key={employee.userId} className="border-b border-border last:border-0">
                  <td className="py-3 font-mono text-xs text-muted-foreground">
                    {employee.employeeId}
                  </td>
                  <td className="py-3 font-medium text-foreground">{employee.fullName}</td>
                  <td className="py-3 text-right text-muted-foreground">{employee.totalRequests}</td>
                  <td className="py-3 text-right font-medium text-green-600 dark:text-green-400">
                    {employee.approvedDays}
                  </td>
                  <td className="py-3 text-right font-medium text-amber-600 dark:text-amber-400">
                    {employee.pendingDays}
                  </td>
                  <td className="py-3 text-right text-muted-foreground">{employee.rejectedRequests}</td>
                  <td className="py-3 text-right text-muted-foreground">{employee.cancelledRequests}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

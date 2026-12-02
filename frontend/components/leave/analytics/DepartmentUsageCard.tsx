"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Building2 } from "lucide-react";

interface DepartmentUsageCardProps {
  className?: string;
}

/**
 * Placeholder for department-wise usage.
 * Shows "Needs backend support" message since department data is not available on requests.
 */
export function DepartmentUsageCard({ className = "" }: DepartmentUsageCardProps) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base md:text-lg">
          <Building2 className="h-5 w-5" />
          Department Usage
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <Building2 className="h-6 w-6 text-muted-foreground" />
          </div>
          <div className="space-y-1">
            <p className="font-medium text-foreground">Backend Support Required</p>
            <p className="text-sm text-muted-foreground">
              Department information is not available on leave requests.
            </p>
            <p className="text-xs text-muted-foreground">
              TODO: Add department field to request model and analytics endpoint.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

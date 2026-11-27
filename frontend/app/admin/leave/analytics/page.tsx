"use client";

import { PageHeader } from "@/components/shared/pageHeader";
import { AnalyticsDashboard } from "@/components/leave/analytics";

export default function AnalyticsPage() {
  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <PageHeader
        title="Leave Analytics"
        description="Insights and reports on team leave usage"
      />

      <AnalyticsDashboard />
    </div>
  );
}

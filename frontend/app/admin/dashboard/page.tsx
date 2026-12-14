"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Briefcase,
  Building2,
  ClipboardCheck,
  FileText,
  Loader2,
  Users,
} from "lucide-react";
import { DepartmentAnalyticsTable } from "@/components/admin/dashboard/DepartmentAnalyticsTable";
import { MetricCard } from "@/components/admin/dashboard/MetricCard";
import { ProjectStatusChart } from "@/components/admin/dashboard/ProjectStatusChart";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/pageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { isMockMode } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errorHelpers";
import { analyticsService } from "@/services/analyticsService";
import type {
  DepartmentAnalytics,
  MissingReportPersonRow,
  OverviewAnalyticsResponse,
  ProjectStatusBreakdown,
  SystemMetrics,
} from "@/types/analytics";

export default function AdminDashboardPage() {
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [overview, setOverview] = useState<OverviewAnalyticsResponse | null>(null);
  const [deptAnalytics, setDeptAnalytics] = useState<DepartmentAnalytics[]>([]);
  const [projectStatus, setProjectStatus] = useState<ProjectStatusBreakdown[]>([]);
  const [missingReports, setMissingReports] = useState<MissingReportPersonRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const loadDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const [metricsData, deptData, projectData] = await Promise.all([
        analyticsService.getSystemMetrics(),
        analyticsService.getDepartmentAnalytics(),
        analyticsService.getProjectStatusBreakdown(),
      ]);

      setMetrics(metricsData);
      setDeptAnalytics(deptData);
      setProjectStatus(projectData);

      if (!isMockMode()) {
        const [ov, missing] = await Promise.all([
          analyticsService.getOverview(),
          analyticsService.getMissingReports(),
        ]);
        setOverview(ov);
        setMissingReports(missing.results.filter((r) => r.missing_days > 0));
      }
    } catch (err) {
      // Backend not available - show mock data instead
      console.warn("Backend API unavailable, displaying mock data");
      
      // Show mock data if backend is not available
      setMetrics({
        totalEmployees: 45,
        activeEmployees: 42,
        totalDepartments: 6,
        activeDepartments: 6,
        totalProjects: 12,
        activeProjects: 8,
        pendingProposals: 2,
      });
      setDeptAnalytics([
        {
          departmentId: "1",
          departmentName: "Engineering",
          memberCount: 15,
          activeProjects: 4,
          leaveUtilizationRate: 0,
        },
        {
          departmentId: "2",
          departmentName: "Design",
          memberCount: 8,
          activeProjects: 2,
          leaveUtilizationRate: 0,
        },
      ]);
      setProjectStatus([
        { status: "planning", count: 2, percentage: 16.7 },
        { status: "active", count: 8, percentage: 66.7 },
        { status: "on_hold", count: 1, percentage: 8.3 },
        { status: "completed", count: 1, percentage: 8.3 },
        { status: "archived", count: 0, percentage: 0 },
      ]);
      
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  if (error) {
    return (
      <>
        <PageHeader title="Admin Dashboard" description="System-wide analytics and insights" />
        <ErrorState error={error} message={getErrorMessage(error)} onRetry={loadDashboardData} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Admin Dashboard"
        description="System-wide analytics and insights"
        actions={
          <div className="flex gap-2">
            <Link href="/admin/users">
              <Button variant="outline" size="sm">
                <Users className="mr-2 h-4 w-4" />
                Manage Users
              </Button>
            </Link>
            <Link href="/admin/department">
              <Button variant="outline" size="sm">
                <Building2 className="mr-2 h-4 w-4" />
                Manage Departments
              </Button>
            </Link>
          </div>
        }
      />

      {loading ? (
        <div className="flex h-96 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              title="Total Employees"
              value={metrics?.totalEmployees || 0}
              subtitle={`${metrics?.activeEmployees || 0} active`}
              icon={Users}
              iconColor="text-blue-600"
            />
            <MetricCard
              title="Departments"
              value={metrics?.totalDepartments || 0}
              subtitle={`${metrics?.activeDepartments || 0} active`}
              icon={Building2}
              iconColor="text-purple-600"
            />
            <MetricCard
              title="Active Projects"
              value={metrics?.activeProjects || 0}
              subtitle={`${metrics?.totalProjects || 0} total`}
              icon={Briefcase}
              iconColor="text-green-600"
            />
            <MetricCard
              title="Pending Leave"
              value={metrics?.pendingLeaveRequests || 0}
              subtitle="Awaiting decision"
              icon={FileText}
              iconColor="text-orange-600"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Link href="/admin/leave/requests">
              <div className="group cursor-pointer rounded-lg border border-orange-200 bg-orange-50 p-4 transition-all hover:border-orange-300 hover:shadow-md dark:border-orange-900 dark:bg-orange-950">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-orange-100 p-2 dark:bg-orange-900">
                    <AlertCircle className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-orange-900 dark:text-orange-100">
                      Pending Leave Requests
                    </h4>
                    <p className="mt-1 text-sm text-orange-700 dark:text-orange-300">
                      {metrics?.pendingLeaveRequests || 0} requests need review
                    </p>
                  </div>
                </div>
              </div>
            </Link>

            <Link href="/admin/team-reports">
              <div className="group cursor-pointer rounded-lg border border-green-200 bg-green-50 p-4 transition-all hover:border-green-300 hover:shadow-md dark:border-green-900 dark:bg-green-950">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-green-100 p-2 dark:bg-green-900">
                    <ClipboardCheck className="h-5 w-5 text-green-600 dark:text-green-400" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-green-900 dark:text-green-100">
                      Reports Today
                    </h4>
                    <p className="mt-1 text-sm text-green-700 dark:text-green-300">
                      {overview
                        ? `${overview.reports_today.submitted_count} / ${overview.reports_today.expected_count} submitted (${Math.round(overview.reports_today.submission_rate * 100)}%)`
                        : "Review daily reports"}
                    </p>
                  </div>
                </div>
              </div>
            </Link>

            <Link href="/admin/attendance">
              <div className="group cursor-pointer rounded-lg border border-blue-200 bg-blue-50 p-4 transition-all hover:border-blue-300 hover:shadow-md dark:border-blue-900 dark:bg-blue-950">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-blue-100 p-2 dark:bg-blue-900">
                    <Users className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-blue-900 dark:text-blue-100">
                      On Leave Today
                    </h4>
                    <p className="mt-1 text-sm text-blue-700 dark:text-blue-300">
                      {overview
                        ? `${overview.on_leave_today_count} employee(s) on leave today`
                        : "Monitor attendance & leave"}
                    </p>
                  </div>
                </div>
              </div>
            </Link>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <ProjectStatusChart data={projectStatus} loading={false} />
            <DepartmentAnalyticsTable data={deptAnalytics} loading={false} />
          </div>

          {missingReports.length > 0 ? (
            <Card className="p-6">
              <h3 className="mb-3 font-semibold">Missing Daily Reports (Current Month)</h3>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {missingReports.slice(0, 9).map((person) => (
                  <div
                    key={person.user_id}
                    className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{person.name}</p>
                      <p className="text-xs capitalize text-muted-foreground">{person.role}</p>
                    </div>
                    <span className="ml-2 shrink-0 text-xs font-semibold text-amber-600">
                      {person.missing_days} missing
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}
        </div>
      )}
    </>
  );
}

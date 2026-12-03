"use client";

import { useState } from "react";
import {
  Briefcase,
  Building2,
  Calendar,
  ClipboardList,
  Clock,
  Download,
  FileText,
  Loader2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/pageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { shouldShowAttendanceStatus } from "@/lib/attendanceRules";
import { getErrorMessage } from "@/lib/errorHelpers";
import { downloadCSV, formatDateForExport } from "@/lib/exportUtils";
import { attendanceService } from "@/services/attendanceService";
import { dailyReportService } from "@/services/dailyReportService";
import { departmentService } from "@/services/departmentService";
import { leaveService } from "@/services/leaveService";
import { projectService } from "@/services/projectService";
import { userService } from "@/services/userService";

const today = () => new Date().toISOString().split("T")[0];

async function fetchAllDrfPages<T>(
  fetchPage: (page: number) => Promise<{ count: number; next: string | null; results: T[] }>,
): Promise<T[]> {
  const all: T[] = [];
  let page = 1;
  while (true) {
    const res = await fetchPage(page);
    all.push(...res.results);
    if (!res.next || res.results.length === 0) break;
    page += 1;
  }
  return all;
}

export default function ExportsPage() {
  const [exporting, setExporting] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  async function runExport(id: string, label: string, task: () => Promise<number>) {
    try {
      setExporting(id);
      const count = await task();
      toast.success(`Exported ${count} ${label} to CSV`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(null);
    }
  }

  const exportUsers = () =>
    runExport("users", "users", async () => {
      const users = await fetchAllDrfPages((page) =>
        userService.getUsers({ page, page_size: 100 }),
      );

      const rows = users.map((user) => ({
        employee_id: user.employee_id,
        email: user.email,
        first_name: user.profile?.first_name ?? "",
        last_name: user.profile?.last_name ?? "",
        role: user.role,
        designation: user.profile?.designation ?? "",
        phone: user.profile?.phone ?? "",
        join_date: formatDateForExport(user.profile?.join_date ?? null),
        is_active: user.is_active ? "Yes" : "No",
        departments: user.departments.map((d) => d.department_name).join("; "),
      }));

      downloadCSV(`users_export_${today()}.csv`, rows, [
        "employee_id",
        "email",
        "first_name",
        "last_name",
        "role",
        "designation",
        "phone",
        "join_date",
        "is_active",
        "departments",
      ]);
      return rows.length;
    });

  const exportDepartments = () =>
    runExport("departments", "departments", async () => {
      const departments = await fetchAllDrfPages((page) =>
        departmentService.getDepartments({ page, page_size: 100 }),
      );

      const rows = departments.map((dept) => ({
        name: dept.name,
        code: dept.code,
        description: dept.description || "",
        active_member_count: dept.active_member_count,
        is_active: dept.is_active ? "Yes" : "No",
        created_at: formatDateForExport(dept.created_at),
      }));

      downloadCSV(`departments_export_${today()}.csv`, rows, [
        "name",
        "code",
        "description",
        "active_member_count",
        "is_active",
        "created_at",
      ]);
      return rows.length;
    });

  const exportProjects = () =>
    runExport("projects", "projects", async () => {
      const projects = await fetchAllDrfPages((page) =>
        projectService.getProjects({ page, page_size: 100 }),
      );

      const rows = projects.map((project) => ({
        name: project.name,
        description: project.description || "",
        status: project.status,
        department: project.department?.name || "",
        created_by: `${project.created_by.first_name} ${project.created_by.last_name}`.trim(),
        active_members: project.active_member_count,
        start_date: formatDateForExport(project.start_date),
        end_date: formatDateForExport(project.end_date),
        created_at: formatDateForExport(project.created_at),
      }));

      downloadCSV(`projects_export_${today()}.csv`, rows, [
        "name",
        "description",
        "status",
        "department",
        "created_by",
        "active_members",
        "start_date",
        "end_date",
        "created_at",
      ]);
      return rows.length;
    });

  const exportLeaveRequests = () =>
    runExport("leave", "leave requests", async () => {
      const all = [];
      let page = 1;
      while (true) {
        const res = await leaveService.getTeamRequests({
          from: dateFrom || undefined,
          to: dateTo || undefined,
          page,
          pageSize: 100,
        });
        all.push(...res.results);
        if (all.length >= res.count || res.results.length === 0) break;
        page += 1;
      }

      const rows = all.map((request) => {
        const decision = request.decisions[0];
        return {
          employee: request.requester.fullName,
          employee_id: request.requester.employeeId,
          leave_type: request.leaveType.name,
          reason_category: request.reasonCategory,
          start_date: formatDateForExport(request.startDate),
          end_date: formatDateForExport(request.endDate),
          total_days: request.daysCount,
          status: request.status,
          reason: request.reason || "",
          reviewed_by: decision?.decider.fullName ?? "",
          review_comment: decision?.comment ?? "",
          created_at: formatDateForExport(request.createdAt),
        };
      });

      downloadCSV(`leave_requests_export_${today()}.csv`, rows, [
        "employee",
        "employee_id",
        "leave_type",
        "reason_category",
        "start_date",
        "end_date",
        "total_days",
        "status",
        "reason",
        "reviewed_by",
        "review_comment",
        "created_at",
      ]);
      return rows.length;
    });

  const exportDailyReports = () =>
    runExport("reports", "daily reports", async () => {
      const all = [];
      let page = 1;
      while (true) {
        const res = await dailyReportService.getAllReports({
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          page,
          pageSize: 100,
        });
        all.push(...res.results);
        if (all.length >= res.count || res.results.length === 0) break;
        page += 1;
      }

      const rows = all.map((r) => ({
        employee: r.author.fullName,
        employee_id: r.author.employeeId,
        report_date: formatDateForExport(r.reportDate),
        project: r.project?.name ?? "",
        status: r.status,
        review_status: r.reviewStatus ?? "",
        content: r.content,
        submitted_at: formatDateForExport(r.submittedAt),
      }));

      downloadCSV(`daily_reports_export_${today()}.csv`, rows, [
        "employee",
        "employee_id",
        "report_date",
        "project",
        "status",
        "review_status",
        "content",
        "submitted_at",
      ]);
      return rows.length;
    });

  const exportAttendance = () =>
    runExport("attendance", "attendance records", async () => {
      const all = await fetchAllDrfPages((page) =>
        attendanceService.getTeamAttendance({
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
          page,
          page_size: 100,
        }),
      );

      const rows = all.map((day) => ({
        employee: `${day.user.first_name} ${day.user.last_name}`.trim() || day.user.email,
        employee_id: day.user.employee_id,
        date: day.date,
        status: shouldShowAttendanceStatus(day) ? day.status : "",
        first_in: day.first_in ?? "",
        last_out: day.last_out ?? "",
        worked_minutes: day.worked_minutes,
        is_corrected: day.is_corrected ? "Yes" : "No",
        source: day.source,
      }));

      downloadCSV(`attendance_export_${today()}.csv`, rows, [
        "employee",
        "employee_id",
        "date",
        "status",
        "first_in",
        "last_out",
        "worked_minutes",
        "is_corrected",
        "source",
      ]);
      return rows.length;
    });

  const exportOptions = [
    {
      id: "users",
      title: "Users",
      description: "Export all users with profiles and department assignments",
      icon: Users,
      action: exportUsers,
      hasDateFilter: false,
    },
    {
      id: "departments",
      title: "Departments",
      description: "Export all departments with member counts",
      icon: Building2,
      action: exportDepartments,
      hasDateFilter: false,
    },
    {
      id: "projects",
      title: "Projects",
      description: "Export all projects with status and member information",
      icon: Briefcase,
      action: exportProjects,
      hasDateFilter: false,
    },
    {
      id: "leave",
      title: "Leave Requests",
      description: "Export leave requests with optional date range filter",
      icon: Calendar,
      action: exportLeaveRequests,
      hasDateFilter: true,
    },
    {
      id: "reports",
      title: "Daily Reports",
      description: "Export team daily reports with optional date range filter",
      icon: ClipboardList,
      action: exportDailyReports,
      hasDateFilter: true,
    },
    {
      id: "attendance",
      title: "Attendance",
      description: "Export team attendance records with optional date range filter",
      icon: Clock,
      action: exportAttendance,
      hasDateFilter: true,
    },
  ];

  return (
    <>
      <PageHeader
        title="Data Export"
        description="Export system data to CSV format for reporting and analysis"
      />

      <Card className="mb-6 p-4">
        <h3 className="mb-3 font-semibold">
          Date Range Filter (for Leave, Daily Reports &amp; Attendance)
        </h3>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="dateFrom">From Date</Label>
            <Input
              id="dateFrom"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="dateTo">To Date</Label>
            <Input id="dateTo" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {exportOptions.map((option) => {
          const Icon = option.icon;
          const isExporting = exporting === option.id;

          return (
            <Card key={option.id} className="p-6">
              <div className="mb-4 flex items-start gap-3">
                <div className="rounded-lg bg-primary/10 p-2">
                  <Icon className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold">{option.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{option.description}</p>
                </div>
              </div>

              <Button
                onClick={option.action}
                disabled={isExporting}
                className="w-full"
                variant="outline"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Exporting...
                  </>
                ) : (
                  <>
                    <Download className="mr-2 h-4 w-4" />
                    Export to CSV
                  </>
                )}
              </Button>

              {option.hasDateFilter && (dateFrom || dateTo) ? (
                <p className="mt-2 text-xs text-muted-foreground">
                  {dateFrom && dateTo
                    ? `Filtering: ${dateFrom} to ${dateTo}`
                    : dateFrom
                      ? `From: ${dateFrom}`
                      : `To: ${dateTo}`}
                </p>
              ) : null}
            </Card>
          );
        })}
      </div>

      <Card className="mt-6 p-4">
        <div className="flex items-start gap-3">
          <FileText className="mt-0.5 h-5 w-5 text-muted-foreground" />
          <div>
            <h4 className="font-semibold">Export Format</h4>
            <p className="mt-1 text-sm text-muted-foreground">
              All exports are generated in CSV (Comma-Separated Values) format using full pagination
              across the backend API.
            </p>
          </div>
        </div>
      </Card>
    </>
  );
}

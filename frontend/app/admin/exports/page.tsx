"use client";

import { useState } from "react";
import { PageHeader } from "@/components/shared/pageHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadCSV, formatDateForExport } from "@/lib/exportUtils";
import { userService } from "@/services/userService";
import { getDepartments } from "@/services/departmentService";
import { projectService } from "@/services/projectService";
import { leaveService } from "@/services/leaveService";
import { Download, FileText, Users, Building2, Briefcase, Calendar, Loader2 } from "lucide-react";

// Simple toast alternative
function showToast(message: string) {
  alert(message);
}

export default function ExportsPage() {
  const toast = (config: { title: string; description: string; variant?: string }) => {
    showToast(`${config.title}: ${config.description}`);
  };
  const [exporting, setExporting] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  async function exportUsers() {
    try {
      setExporting("users");
      const data = await userService.getUsers({ page_size: 1000 });
      
      const exportData = data.results.map((user) => ({
        employee_id: user.employee_id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        role: user.role,
        designation: user.profile.designation,
        phone: user.profile.phone || "",
        join_date: formatDateForExport(user.profile.join_date),
        is_active: user.is_active ? "Yes" : "No",
        departments: user.departments.map((d) => d.name).join("; "),
      }));

      downloadCSV(
        `users_export_${new Date().toISOString().split("T")[0]}.csv`,
        exportData,
        [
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
        ]
      );

      toast({
        title: "Export Complete",
        description: `Exported ${data.results.length} users to CSV`,
      });
    } catch (err: any) {
      toast({
        title: "Export Failed",
        description: err?.message || "Failed to export users",
        variant: "destructive",
      });
    } finally {
      setExporting(null);
    }
  }

  async function exportDepartments() {
    try {
      setExporting("departments");
      // Note: getDepartments requires token, using placeholder for now
      // In real app, would get token from auth context
      const data = await getDepartments("", {});

      const exportData = data.results.map((dept) => ({
        name: dept.name,
        code: dept.code,
        description: dept.description || "",
        active_member_count: dept.active_member_count,
        is_active: dept.is_active ? "Yes" : "No",
        created_at: formatDateForExport(dept.created_at),
      }));

      downloadCSV(
        `departments_export_${new Date().toISOString().split("T")[0]}.csv`,
        exportData,
        ["name", "code", "description", "active_member_count", "is_active", "created_at"]
      );

      toast({
        title: "Export Complete",
        description: `Exported ${data.results.length} departments to CSV`,
      });
    } catch (err: any) {
      toast({
        title: "Export Failed",
        description: err?.message || "Failed to export departments",
        variant: "destructive",
      });
    } finally {
      setExporting(null);
    }
  }

  async function exportProjects() {
    try {
      setExporting("projects");
      const data = await projectService.getProjects({ page_size: 1000 });

      const exportData = data.results.map((project) => ({
        name: project.name,
        description: project.description || "",
        status: project.status,
        department: project.department?.name || "",
        created_by: `${project.created_by.first_name} ${project.created_by.last_name}`,
        active_members: project.active_member_count,
        start_date: formatDateForExport(project.start_date),
        end_date: formatDateForExport(project.end_date),
        created_at: formatDateForExport(project.created_at),
      }));

      downloadCSV(
        `projects_export_${new Date().toISOString().split("T")[0]}.csv`,
        exportData,
        [
          "name",
          "description",
          "status",
          "department",
          "created_by",
          "active_members",
          "start_date",
          "end_date",
          "created_at",
        ]
      );

      toast({
        title: "Export Complete",
        description: `Exported ${data.results.length} projects to CSV`,
      });
    } catch (err: any) {
      toast({
        title: "Export Failed",
        description: err?.message || "Failed to export projects",
        variant: "destructive",
      });
    } finally {
      setExporting(null);
    }
  }

  async function exportLeaveRequests() {
    try {
      setExporting("leave");
      const data = await leaveService.getTeamRequests({
        from: dateFrom || undefined,
        to: dateTo || undefined,
      });

      const exportData = data.results.map((request: any) => ({
        employee: `${request.user.firstName} ${request.user.lastName}`,
        employee_id: request.user.employeeId,
        leave_type: request.leaveType.name,
        start_date: formatDateForExport(request.startDate),
        end_date: formatDateForExport(request.endDate),
        total_days: request.totalDays,
        status: request.status,
        reason: request.reason || "",
        reviewed_by: request.reviewedBy
          ? `${request.reviewedBy.firstName} ${request.reviewedBy.lastName}`
          : "",
        review_comment: request.reviewComment || "",
        created_at: formatDateForExport(request.createdAt),
      }));

      downloadCSV(
        `leave_requests_export_${new Date().toISOString().split("T")[0]}.csv`,
        exportData,
        [
          "employee",
          "employee_id",
          "leave_type",
          "start_date",
          "end_date",
          "total_days",
          "status",
          "reason",
          "reviewed_by",
          "review_comment",
          "created_at",
        ]
      );

      toast({
        title: "Export Complete",
        description: `Exported ${data.results.length} leave requests to CSV`,
      });
    } catch (err: any) {
      toast({
        title: "Export Failed",
        description: err?.message || "Failed to export leave requests",
        variant: "destructive",
      });
    } finally {
      setExporting(null);
    }
  }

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
  ];

  return (
    <>
      <PageHeader
        title="Data Export"
        description="Export system data to CSV format for reporting and analysis"
      />

      {/* Info Notice */}
      <div className="mb-6 rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950">
        <p className="text-sm text-blue-700 dark:text-blue-300">
          <strong>Note:</strong> Exports are generated client-side from current API data. Large
          datasets may take a moment to download. Files are saved as CSV format compatible with
          Excel and other spreadsheet applications.
        </p>
      </div>

      {/* Date Range Filter (for applicable exports) */}
      <Card className="mb-6 p-4">
        <h3 className="mb-3 font-semibold">Date Range Filter (for Leave Requests)</h3>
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

      {/* Export Options */}
      <div className="grid gap-4 md:grid-cols-2">
        {exportOptions.map((option) => {
          const Icon = option.icon;
          const isExporting = exporting === option.id;

          return (
            <Card key={option.id} className="p-6">
              <div className="mb-4 flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-primary/10 p-2">
                    <Icon className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold">{option.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{option.description}</p>
                  </div>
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

              {option.hasDateFilter && (dateFrom || dateTo) && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {dateFrom && dateTo
                    ? `Filtering: ${dateFrom} to ${dateTo}`
                    : dateFrom
                      ? `From: ${dateFrom}`
                      : `To: ${dateTo}`}
                </p>
              )}
            </Card>
          );
        })}
      </div>

      {/* Export Format Info */}
      <Card className="mt-6 p-4">
        <div className="flex items-start gap-3">
          <FileText className="mt-0.5 h-5 w-5 text-muted-foreground" />
          <div>
            <h4 className="font-semibold">Export Format</h4>
            <p className="mt-1 text-sm text-muted-foreground">
              All exports are generated in CSV (Comma-Separated Values) format, which can be opened
              in Microsoft Excel, Google Sheets, or any spreadsheet application. Data includes all
              relevant fields with proper headers.
            </p>
          </div>
        </div>
      </Card>
    </>
  );
}

"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import { Calendar, ChevronDown, ChevronUp, Database, FileText, Loader2, Search, Shield, User } from "lucide-react";
import { DataPagination } from "@/components/shared/DataPagination";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/pageHeader";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getErrorMessage } from "@/lib/errorHelpers";
import { auditService } from "@/services/auditService";
import type { AuditLog } from "@/types/audit";

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [targetTypeFilter, setTargetTypeFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [expandedLog, setExpandedLog] = useState<string | null>(null);

  const loadAuditLogs = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await auditService.getAuditLogs({
        search: search || undefined,
        action: actionFilter !== "all" ? actionFilter : undefined,
        target_type: targetTypeFilter !== "all" ? targetTypeFilter : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        page,
        page_size: 20,
      });
      setLogs(data.results);
      setCount(data.count);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, actionFilter, targetTypeFilter, dateFrom, dateTo, page]);

  useEffect(() => {
    loadAuditLogs();
  }, [loadAuditLogs]);

  const actionCategories = ["account", "leave", "department", "project", "report", "attendance", "policy"];
  const targetTypes = ["User", "LeaveRequest", "Department", "Project", "DailyReport", "AttendanceCorrection", "PolicySetting"];

  function getActionColor(action: string) {
    if (action.includes("created")) return "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300";
    if (action.includes("deleted") || action.includes("deactivated") || action.includes("archived")) {
      return "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300";
    }
    if (action.includes("updated") || action.includes("changed")) {
      return "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300";
    }
    if (action.includes("approved")) return "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300";
    if (action.includes("rejected")) return "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300";
    return "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300";
  }

  function getTargetIcon(targetType: string) {
    if (targetType === "User") return User;
    if (targetType === "Department") return Shield;
    if (targetType === "Project" || targetType === "ProjectMember") return FileText;
    return Database;
  }

  return (
    <>
      <PageHeader
        title="Audit Log"
        description="System-wide activity trail and security monitoring"
      />

      <Card className="mb-4 p-4">
        <div className="grid gap-4 md:grid-cols-5">
          <div className="space-y-2">
            <Label htmlFor="search">Search</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="search"
                placeholder="Action, actor, or reason..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-9"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="action">Action Category</Label>
            <Select
              value={actionFilter}
              onValueChange={(v) => {
                if (v) {
                  setActionFilter(v);
                  setPage(1);
                }
              }}
            >
              <SelectTrigger id="action">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Actions</SelectItem>
                {actionCategories.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {cat.charAt(0).toUpperCase() + cat.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="target">Target Type</Label>
            <Select
              value={targetTypeFilter}
              onValueChange={(v) => {
                if (v) {
                  setTargetTypeFilter(v);
                  setPage(1);
                }
              }}
            >
              <SelectTrigger id="target">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {targetTypes.map((type) => (
                  <SelectItem key={type} value={type}>
                    {type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="dateFrom">Date From</Label>
            <Input
              id="dateFrom"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="dateTo">Date To</Label>
            <Input
              id="dateTo"
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
      </Card>

      {loading ? (
        <div className="flex h-96 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={loadAuditLogs} />
      ) : logs.length === 0 ? (
        <Card className="p-12">
          <p className="text-center text-sm text-muted-foreground">No audit logs found</p>
        </Card>
      ) : (
        <div className="space-y-4">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[200px]">Timestamp</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Target</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => {
                  const TargetIcon = getTargetIcon(log.target_type);
                  const isExpanded = expandedLog === log.id;

                  return (
                    <Fragment key={log.id}>
                      <TableRow className="hover:bg-muted/50">
                        <TableCell>
                          <div className="flex items-center gap-2 text-sm">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <span>{format(new Date(log.created_at), "MMM d, HH:mm")}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {log.actor ? (
                            <div className="flex items-center gap-2">
                              <Avatar className="h-7 w-7">
                                <AvatarFallback className="text-xs">
                                  {log.actor.first_name[0] ?? ""}
                                  {log.actor.last_name[0] ?? ""}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="text-sm font-medium">
                                  {log.actor.first_name} {log.actor.last_name}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {log.actor.employee_id}
                                </p>
                              </div>
                            </div>
                          ) : (
                            <Badge variant="secondary">System</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge className={getActionColor(log.action)}>{log.action}</Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <TargetIcon className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm">{log.target_type}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <p className="text-sm text-muted-foreground">{log.reason || "—"}</p>
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setExpandedLog(isExpanded ? null : log.id)}
                          >
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </Button>
                        </TableCell>
                      </TableRow>

                      {isExpanded ? (
                        <TableRow>
                          <TableCell colSpan={6} className="bg-muted/30">
                            <div className="space-y-3 p-4">
                              <div className="grid gap-4 md:grid-cols-2">
                                <div>
                                  <p className="text-xs font-semibold text-muted-foreground">
                                    Before
                                  </p>
                                  {log.before ? (
                                    <pre className="mt-1 overflow-x-auto rounded bg-background p-2 text-xs">
                                      {JSON.stringify(log.before, null, 2)}
                                    </pre>
                                  ) : (
                                    <p className="mt-1 text-xs text-muted-foreground">—</p>
                                  )}
                                </div>
                                <div>
                                  <p className="text-xs font-semibold text-muted-foreground">
                                    After
                                  </p>
                                  {log.after ? (
                                    <pre className="mt-1 overflow-x-auto rounded bg-background p-2 text-xs">
                                      {JSON.stringify(log.after, null, 2)}
                                    </pre>
                                  ) : (
                                    <p className="mt-1 text-xs text-muted-foreground">—</p>
                                  )}
                                </div>
                              </div>
                              <div className="grid gap-2 text-xs">
                                <div className="flex gap-2">
                                  <span className="font-semibold text-muted-foreground">
                                    Target ID:
                                  </span>
                                  <span className="font-mono">{log.target_id}</span>
                                </div>
                                {log.ip_address ? (
                                  <div className="flex gap-2">
                                    <span className="font-semibold text-muted-foreground">
                                      IP Address:
                                    </span>
                                    <span className="font-mono">{log.ip_address}</span>
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : null}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </Card>

          <DataPagination page={page} pageSize={20} count={count} onPageChange={setPage} />
        </div>
      )}
    </>
  );
}

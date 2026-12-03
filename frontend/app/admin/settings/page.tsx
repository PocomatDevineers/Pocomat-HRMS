"use client";

import { AlertCircle, Info, Loader2, RefreshCw, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/shared/pageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePolicy } from "@/hooks/usePolicy";
import {
  formatDayListLabel,
  formatFullDayDuration,
  formatTime12Hour,
  formatWorkingHoursLabel,
} from "@/lib/policy";

function PolicyField({
  label,
  value,
  hint,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="rounded-lg border bg-muted/20 p-4">
      <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-1.5 text-sm font-semibold text-foreground">{value}</div>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export default function SettingsPage() {
  const { policy, loading, error, isLoaded, reload } = usePolicy();

  if (loading && !isLoaded) {
    return (
      <>
        <PageHeader
          title="System Policy & Settings"
          description="Active company policy enforced by the HRMS server"
        />
        <div className="flex h-80 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Policy & Settings"
        description="Read-only view of the active company policy returned by the backend"
        actions={
          <Button variant="outline" size="sm" onClick={() => reload()} disabled={loading}>
            {loading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="mr-2 h-4 w-4" />
            )}
            Refresh Policy
          </Button>
        }
      />

      <div
        role="note"
        className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-foreground"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div>
          <p className="font-medium">Managed in server configuration</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Company policy is read-only here and controlled via server configuration (Django
            settings and environment variables). Changes must be deployed on the backend.
          </p>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">Could not load active policy from the server</p>
              <p className="text-xs opacity-90">
                {error}. Showing safe fallback defaults below until the policy endpoint responds.
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => reload()} disabled={loading}>
            Retry
          </Button>
        </div>
      ) : null}

      <Tabs defaultValue="general" className="space-y-4">
        <TabsList>
          <TabsTrigger value="general">General &amp; Schedule</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="leave">Leave</TabsTrigger>
          <TabsTrigger value="reports">Daily Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <Card className="space-y-4 p-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold">General &amp; Schedule</h3>
              <Badge variant="secondary" className="gap-1">
                <ShieldCheck className="h-3.5 w-3.5" />
                Read-only
              </Badge>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <PolicyField
                label="Business Timezone"
                value={<span className="font-mono">{policy.business_timezone}</span>}
                hint="Used for attendance days, leave cutoffs, and daily report dates."
              />
              <PolicyField
                label="Working Hours"
                value={formatWorkingHoursLabel(policy)}
                hint={`${policy.attendance.work_start_time} – ${policy.attendance.work_end_time} (24h)`}
              />
              <PolicyField
                label="Working Days"
                value={
                  <div className="space-y-2">
                    <div>{formatDayListLabel(policy.working_days)}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {policy.working_days.map((day) => (
                        <Badge key={day} variant="outline" className="capitalize">
                          {day}
                        </Badge>
                      ))}
                    </div>
                  </div>
                }
              />
              <PolicyField
                label="Weekly Off Days"
                value={
                  <div className="space-y-2">
                    <div>{formatDayListLabel(policy.weekly_off_days)}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {policy.weekly_off_days.map((day) => (
                        <Badge key={day} variant="secondary" className="capitalize">
                          {day}
                        </Badge>
                      ))}
                    </div>
                  </div>
                }
              />
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="attendance">
          <Card className="space-y-4 p-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold">Attendance Policy</h3>
              <Badge variant="secondary" className="gap-1">
                <ShieldCheck className="h-3.5 w-3.5" />
                Read-only
              </Badge>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <PolicyField
                label="Work Start Time"
                value={`${formatTime12Hour(policy.attendance.work_start_time)} (${policy.attendance.work_start_time})`}
              />
              <PolicyField
                label="Work End Time"
                value={`${formatTime12Hour(policy.attendance.work_end_time)} (${policy.attendance.work_end_time})`}
              />
              <PolicyField
                label="Full-Day Threshold"
                value={`${formatFullDayDuration(policy.attendance.full_day_minutes)} (${policy.attendance.full_day_minutes} minutes)`}
                hint="Minimum worked duration required for full-day attendance."
              />
              <PolicyField
                label="Correction Window"
                value={`${policy.attendance.correction_window_days} ${policy.attendance.correction_window_days === 1 ? "day" : "days"}`}
                hint="Maximum age in days for admin attendance corrections."
              />
              <div className="md:col-span-2">
                <PolicyField
                  label="Tracked Roles"
                  value={
                    <div className="flex flex-wrap gap-1.5">
                      {policy.attendance.tracked_roles.map((role) => (
                        <Badge key={role} variant="outline" className="capitalize">
                          {role}
                        </Badge>
                      ))}
                    </div>
                  }
                  hint="User roles included in daily attendance computation."
                />
              </div>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="leave" className="space-y-4">
          <Card className="space-y-4 p-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold">Leave Rules</h3>
              <Badge variant="secondary" className="gap-1">
                <ShieldCheck className="h-3.5 w-3.5" />
                Read-only
              </Badge>
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <PolicyField
                label="Casual Leave Carry-Over"
                value={
                  policy.leave.casual_carry_over.carries_over
                    ? `Enabled (max ${policy.leave.casual_carry_over.max_days} days)`
                    : "Disabled"
                }
              />
              <PolicyField
                label="Revert Window"
                value={`${policy.leave.revert_window_hours} hours`}
                hint="Time after approval during which future leave may be reverted."
              />
              <PolicyField
                label="Minimum Reason Length"
                value={`${policy.leave.reason_min_length} characters`}
              />
              <PolicyField
                label="Travel Proof Upload Window"
                value={
                  policy.leave.travel_proof_window_days === 0
                    ? "Same day only (0 days)"
                    : `${policy.leave.travel_proof_window_days} ${policy.leave.travel_proof_window_days === 1 ? "day" : "days"}`
                }
              />
              <div className="md:col-span-2">
                <PolicyField
                  label="Proof-Required Categories"
                  value={
                    <div className="flex flex-wrap gap-1.5">
                      {policy.leave.proof_required_categories.map((category) => (
                        <Badge key={category} variant="outline" className="capitalize">
                          {category}
                        </Badge>
                      ))}
                    </div>
                  }
                />
              </div>
            </div>
          </Card>

          <Card className="space-y-4 p-6">
            <h3 className="font-semibold">Monthly Leave Allowances by Type</h3>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-xs font-semibold uppercase text-muted-foreground">
                    <th className="px-4 py-3 text-left">Code</th>
                    <th className="px-4 py-3 text-left">Name</th>
                    <th className="px-4 py-3 text-left">Monthly Allowance</th>
                    <th className="px-4 py-3 text-left">Carries Over</th>
                    <th className="px-4 py-3 text-left">Max Carry-Over Days</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {policy.leave.monthly_allowance_by_type.map((lt) => (
                    <tr key={lt.code}>
                      <td className="px-4 py-3 font-mono text-xs">{lt.code}</td>
                      <td className="px-4 py-3 font-medium">{lt.name}</td>
                      <td className="px-4 py-3">{lt.monthly_allowance} days</td>
                      <td className="px-4 py-3">
                        <Badge variant={lt.carries_over ? "default" : "secondary"}>
                          {lt.carries_over ? "Yes" : "No"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">{lt.carry_over_max_days} days</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <Card className="space-y-4 p-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold">Daily Reports Policy</h3>
              <Badge variant="secondary" className="gap-1">
                <ShieldCheck className="h-3.5 w-3.5" />
                Read-only
              </Badge>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <PolicyField
                label="Edit Cutoff"
                value={`${policy.daily_reports.edit_cutoff_days} ${policy.daily_reports.edit_cutoff_days === 1 ? "day" : "days"}`}
                hint="Days after the report date during which non-approved reports remain editable."
              />
              <PolicyField
                label="Backfill Window"
                value={`${policy.daily_reports.backfill_window_days} ${policy.daily_reports.backfill_window_days === 1 ? "day" : "days"}`}
                hint="How far in the past a new daily report may be created."
              />
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

"use client";

import { useState, useEffect } from "react";
import { PageHeader } from "@/components/shared/pageHeader";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { mockSettingsApi } from "@/mocks/settingsMockApi";
import type { SystemSettings } from "@/types/settings";
import { Loader2, Save, AlertCircle, CheckCircle2, X } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function SettingsPage() {
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadSettings();
  }, []);

  async function loadSettings() {
    try {
      setLoading(true);
      const data = await mockSettingsApi.getSettings();
      setSettings(data);
    } catch (err) {
      console.error("Failed to load settings:", err);
      setError("Failed to load settings");
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    if (!settings) return;
    
    try {
      setSaving(true);
      setError(null);
      await mockSettingsApi.updateSettings(settings);
      setNotice("Settings saved successfully!");
      setTimeout(() => setNotice(null), 3000);
    } catch (err: any) {
      setError(err?.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <>
        <PageHeader
          title="System Settings"
          description="Configure system-wide preferences and policies"
        />
        <div className="flex h-96 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </>
    );
  }

  if (!settings) {
    return (
      <>
        <PageHeader title="System Settings" description="Configure system preferences" />
        <Card className="p-12">
          <div className="text-center">
            <AlertCircle className="mx-auto h-12 w-12 text-muted-foreground" />
            <p className="mt-4 text-sm text-muted-foreground">Failed to load settings</p>
            <Button className="mt-4" onClick={loadSettings}>
              Retry
            </Button>
          </div>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="System Settings"
        description="Configure system-wide preferences and policies (Mock-only UI)"
        actions={
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            <Save className="mr-2 h-4 w-4" />
            Save Changes
          </Button>
        }
      />

      {/* Notifications */}
      {notice && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-primary/20 bg-secondary/70 px-4 py-3 text-sm font-medium text-primary">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="flex-1">{notice}</span>
          <button type="button" onClick={() => setNotice(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Mock Notice */}
      <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950">
        <p className="text-sm text-blue-700 dark:text-blue-300">
          <strong>Note:</strong> This is a mock-only interface. Settings changes are stored in
          memory and will reset on page reload. Backend settings API is not yet implemented.
        </p>
      </div>

      <Tabs defaultValue="general" className="space-y-4">
        <TabsList>
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="leave">Leave Management</TabsTrigger>
          <TabsTrigger value="projects">Projects</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
        </TabsList>

        {/* General Settings */}
        <TabsContent value="general">
          <Card className="p-6">
            <h3 className="mb-4 font-semibold">General Settings</h3>
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="companyName">Company Name</Label>
                  <Input
                    id="companyName"
                    value={settings.general.companyName}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        general: { ...settings.general, companyName: e.target.value },
                      })
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="companyEmail">Company Email</Label>
                  <Input
                    id="companyEmail"
                    type="email"
                    value={settings.general.companyEmail}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        general: { ...settings.general, companyEmail: e.target.value },
                      })
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="companyPhone">Company Phone</Label>
                  <Input
                    id="companyPhone"
                    value={settings.general.companyPhone}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        general: { ...settings.general, companyPhone: e.target.value },
                      })
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="timezone">Default Timezone</Label>
                  <Input
                    id="timezone"
                    value={settings.general.defaultTimezone}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        general: { ...settings.general, defaultTimezone: e.target.value },
                      })
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="companyAddress">Company Address</Label>
                <Input
                  id="companyAddress"
                  value={settings.general.companyAddress}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      general: { ...settings.general, companyAddress: e.target.value },
                    })
                  }
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="fiscalYearStart">Fiscal Year Start (MM-DD)</Label>
                  <Input
                    id="fiscalYearStart"
                    placeholder="04-01"
                    value={settings.general.fiscalYearStart}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        general: { ...settings.general, fiscalYearStart: e.target.value },
                      })
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="workingDays">Working Days per Week</Label>
                  <Select
                    value={String(settings.general.workingDaysPerWeek)}
                    onValueChange={(value) =>
                      setSettings({
                        ...settings,
                        general: {
                          ...settings.general,
                          workingDaysPerWeek: Number(value),
                        },
                      })
                    }
                  >
                    <SelectTrigger id="workingDays">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5">5 days</SelectItem>
                      <SelectItem value="6">6 days</SelectItem>
                      <SelectItem value="7">7 days</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          </Card>
        </TabsContent>

        {/* Leave Settings */}
        <TabsContent value="leave">
          <Card className="p-6">
            <h3 className="mb-4 font-semibold">Leave Management Settings</h3>
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Enable Leave Carry Forward</Label>
                  <p className="text-xs text-muted-foreground">
                    Allow unused leave days to carry forward to next year
                  </p>
                </div>
                <Switch
                  checked={settings.leave.enableLeaveCarryForward}
                  onCheckedChange={(checked) =>
                    setSettings({
                      ...settings,
                      leave: { ...settings.leave, enableLeaveCarryForward: checked },
                    })
                  }
                />
              </div>

              {settings.leave.enableLeaveCarryForward && (
                <div className="space-y-2">
                  <Label htmlFor="maxCarryForward">Maximum Carry Forward Days</Label>
                  <Input
                    id="maxCarryForward"
                    type="number"
                    min="0"
                    value={settings.leave.maxCarryForwardDays}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        leave: {
                          ...settings.leave,
                          maxCarryForwardDays: Number(e.target.value),
                        },
                      })
                    }
                  />
                </div>
              )}

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Require Approval for Cancellation</Label>
                  <p className="text-xs text-muted-foreground">
                    Approved leaves require manager approval to cancel
                  </p>
                </div>
                <Switch
                  checked={settings.leave.requireApprovalForCancellation}
                  onCheckedChange={(checked) =>
                    setSettings({
                      ...settings,
                      leave: { ...settings.leave, requireApprovalForCancellation: checked },
                    })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="advanceNotice">Advance Notice Required (days)</Label>
                <Input
                  id="advanceNotice"
                  type="number"
                  min="0"
                  value={settings.leave.advanceNoticeRequired}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      leave: {
                        ...settings.leave,
                        advanceNoticeRequired: Number(e.target.value),
                      },
                    })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Allow Retroactive Applications</Label>
                  <p className="text-xs text-muted-foreground">
                    Permit leave applications for past dates
                  </p>
                </div>
                <Switch
                  checked={settings.leave.retroactiveApplicationAllowed}
                  onCheckedChange={(checked) =>
                    setSettings({
                      ...settings,
                      leave: { ...settings.leave, retroactiveApplicationAllowed: checked },
                    })
                  }
                />
              </div>

              {settings.leave.retroactiveApplicationAllowed && (
                <div className="space-y-2">
                  <Label htmlFor="retroactiveDays">Retroactive Days Limit</Label>
                  <Input
                    id="retroactiveDays"
                    type="number"
                    min="0"
                    value={settings.leave.retroactiveDaysLimit}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        leave: {
                          ...settings.leave,
                          retroactiveDaysLimit: Number(e.target.value),
                        },
                      })
                    }
                  />
                </div>
              )}
            </div>
          </Card>
        </TabsContent>

        {/* Project Settings */}
        <TabsContent value="projects">
          <Card className="p-6">
            <h3 className="mb-4 font-semibold">Project Management Settings</h3>
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Enable Project Proposals</Label>
                  <p className="text-xs text-muted-foreground">
                    Allow employees to submit project ideas
                  </p>
                </div>
                <Switch
                  checked={settings.projects.enableProjectProposals}
                  onCheckedChange={(checked) =>
                    setSettings({
                      ...settings,
                      projects: { ...settings.projects, enableProjectProposals: checked },
                    })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Require Approval for Project Creation</Label>
                  <p className="text-xs text-muted-foreground">
                    New projects need admin/manager approval
                  </p>
                </div>
                <Switch
                  checked={settings.projects.requireApprovalForProjectCreation}
                  onCheckedChange={(checked) =>
                    setSettings({
                      ...settings,
                      projects: {
                        ...settings.projects,
                        requireApprovalForProjectCreation: checked,
                      },
                    })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="projectDuration">Default Project Duration (months)</Label>
                <Input
                  id="projectDuration"
                  type="number"
                  min="1"
                  value={settings.projects.defaultProjectDuration}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      projects: {
                        ...settings.projects,
                        defaultProjectDuration: Number(e.target.value),
                      },
                    })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Allow Member Self-Assignment</Label>
                  <p className="text-xs text-muted-foreground">
                    Members can join projects without approval
                  </p>
                </div>
                <Switch
                  checked={settings.projects.allowMemberSelfAssignment}
                  onCheckedChange={(checked) =>
                    setSettings({
                      ...settings,
                      projects: { ...settings.projects, allowMemberSelfAssignment: checked },
                    })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Enable Task Management</Label>
                  <p className="text-xs text-muted-foreground">
                    Project leads can assign tasks to members
                  </p>
                </div>
                <Switch
                  checked={settings.projects.enableTaskManagement}
                  onCheckedChange={(checked) =>
                    setSettings({
                      ...settings,
                      projects: { ...settings.projects, enableTaskManagement: checked },
                    })
                  }
                />
              </div>
            </div>
          </Card>
        </TabsContent>

        {/* Notification Settings */}
        <TabsContent value="notifications">
          <Card className="p-6">
            <h3 className="mb-4 font-semibold">Notification Settings</h3>
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Email Notifications Enabled</Label>
                  <p className="text-xs text-muted-foreground">Master switch for all email notifications</p>
                </div>
                <Switch
                  checked={settings.notifications.emailNotificationsEnabled}
                  onCheckedChange={(checked) =>
                    setSettings({
                      ...settings,
                      notifications: {
                        ...settings.notifications,
                        emailNotificationsEnabled: checked,
                      },
                    })
                  }
                />
              </div>

              {settings.notifications.emailNotificationsEnabled && (
                <>
                  <div className="space-y-4 rounded-lg border p-4">
                    <h4 className="text-sm font-semibold">Individual Notifications</h4>
                    
                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-normal">Leave Approval</Label>
                      <Switch
                        checked={settings.notifications.notifyOnLeaveApproval}
                        onCheckedChange={(checked) =>
                          setSettings({
                            ...settings,
                            notifications: {
                              ...settings.notifications,
                              notifyOnLeaveApproval: checked,
                            },
                          })
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-normal">Leave Rejection</Label>
                      <Switch
                        checked={settings.notifications.notifyOnLeaveRejection}
                        onCheckedChange={(checked) =>
                          setSettings({
                            ...settings,
                            notifications: {
                              ...settings.notifications,
                              notifyOnLeaveRejection: checked,
                            },
                          })
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-normal">Project Assignment</Label>
                      <Switch
                        checked={settings.notifications.notifyOnProjectAssignment}
                        onCheckedChange={(checked) =>
                          setSettings({
                            ...settings,
                            notifications: {
                              ...settings.notifications,
                              notifyOnProjectAssignment: checked,
                            },
                          })
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-normal">Task Assignment</Label>
                      <Switch
                        checked={settings.notifications.notifyOnTaskAssignment}
                        onCheckedChange={(checked) =>
                          setSettings({
                            ...settings,
                            notifications: {
                              ...settings.notifications,
                              notifyOnTaskAssignment: checked,
                            },
                          })
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-normal">Report Review</Label>
                      <Switch
                        checked={settings.notifications.notifyOnReportReview}
                        onCheckedChange={(checked) =>
                          setSettings({
                            ...settings,
                            notifications: {
                              ...settings.notifications,
                              notifyOnReportReview: checked,
                            },
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label>Daily Digest</Label>
                      <p className="text-xs text-muted-foreground">
                        Send daily summary email
                      </p>
                    </div>
                    <Switch
                      checked={settings.notifications.dailyDigestEnabled}
                      onCheckedChange={(checked) =>
                        setSettings({
                          ...settings,
                          notifications: {
                            ...settings.notifications,
                            dailyDigestEnabled: checked,
                          },
                        })
                      }
                    />
                  </div>

                  {settings.notifications.dailyDigestEnabled && (
                    <div className="space-y-2">
                      <Label htmlFor="digestTime">Daily Digest Time (HH:MM)</Label>
                      <Input
                        id="digestTime"
                        type="time"
                        value={settings.notifications.dailyDigestTime}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            notifications: {
                              ...settings.notifications,
                              dailyDigestTime: e.target.value,
                            },
                          })
                        }
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}

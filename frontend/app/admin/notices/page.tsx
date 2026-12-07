"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/pageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { NoticeForm, type NoticeFormData } from "@/components/notices/NoticeForm";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useNotices } from "@/hooks/useNotices";
import { isHrAdmin } from "@/lib/access";
import { noticeService } from "@/services/noticeService";
import { formatDate } from "@/lib/dates";
import { Megaphone, Plus, Trash2, AlertCircle, Loader2 } from "lucide-react";
import type { Notice } from "@/types/notice";

function getNoticeStatus(notice: Notice): "scheduled" | "active" | "expired" {
  const now = new Date();
  const publishedAt = new Date(notice.publishedAt);
  const expiresAt = notice.expiresAt ? new Date(notice.expiresAt) : null;

  if (publishedAt > now) return "scheduled";
  if (expiresAt && expiresAt <= now) return "expired";
  return "active";
}

function StatusBadge({ status }: { status: "scheduled" | "active" | "expired" }) {
  const variants = {
    scheduled: { label: "Scheduled", className: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300" },
    active: { label: "Active", className: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300" },
    expired: { label: "Expired", className: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300" },
  };

  const variant = variants[status];
  return <Badge className={variant.className}>{variant.label}</Badge>;
}

function PriorityBadge({ priority }: { priority: "normal" | "urgent" }) {
  return priority === "urgent" ? (
    <Badge variant="destructive">Urgent</Badge>
  ) : (
    <Badge variant="secondary">Normal</Badge>
  );
}

export default function AdminNoticesPage() {
  const user = useCurrentUser();
  const router = useRouter();
  const { notices, loading, error, reload } = useNotices();

  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [confirmExpire, setConfirmExpire] = useState<Notice | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Notice | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Redirect non-admins
  if (user && !isHrAdmin(user)) {
    router.push(user.role === "admin" ? "/admin/dashboard" : "/employee/dashboard");
    return null;
  }

  const handleCreate = async (data: NoticeFormData) => {
    setSubmitting(true);
    setActionError(null);
    try {
      await noticeService.createNotice(data);
      setShowForm(false);
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to create notice");
    } finally {
      setSubmitting(false);
    }
  };

  const handleExpire = async (notice: Notice) => {
    setActionLoading(notice.id);
    setActionError(null);
    try {
      await noticeService.expireNotice(notice.id);
      setConfirmExpire(null);
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to expire notice");
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (notice: Notice) => {
    setActionLoading(notice.id);
    setActionError(null);
    try {
      await noticeService.deleteNotice(notice.id);
      setConfirmDelete(null);
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete notice");
    } finally {
      setActionLoading(null);
    }
  };

  if (loading && !notices.length) {
    return (
      <div className="space-y-6">
        <PageHeader title="Notices" description="Manage system-wide notices and announcements" />
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (error && !notices.length) {
    return (
      <div className="space-y-6">
        <PageHeader title="Notices" description="Manage system-wide notices and announcements" />
        <ErrorState error={error} onRetry={reload} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notices"
        description="Manage system-wide notices and announcements"
        actions={
          <Button onClick={() => setShowForm(!showForm)}>
            <Plus className="mr-2 h-4 w-4" />
            New Notice
          </Button>
        }
      />

      {/* Error feedback */}
      {actionError && (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-5 w-5 text-destructive" />
            <div className="flex-1">
              <p className="text-sm font-medium text-destructive">Error</p>
              <p className="text-sm text-destructive/80">{actionError}</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setActionError(null)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      )}

      {/* Create Form */}
      {showForm && (
        <Card>
          <CardContent className="pt-6">
            <h3 className="mb-4 text-lg font-semibold">Create New Notice</h3>
            <NoticeForm
              onSubmit={handleCreate}
              onCancel={() => setShowForm(false)}
              submitting={submitting}
            />
          </CardContent>
        </Card>
      )}

      {/* Notices List */}
      {notices.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          message="No notices yet"
          description="Create your first notice to inform employees about important updates"
        />
      ) : (
        <div className="space-y-4">
          {notices.map((notice) => {
            const status = getNoticeStatus(notice);
            const isLoading = actionLoading === notice.id;

            return (
              <Card key={notice.id}>
                <CardContent className="pt-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex-1 space-y-2">
                      {/* Title & Priority */}
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold">{notice.title}</h3>
                        <PriorityBadge priority={notice.priority} />
                        <StatusBadge status={status} />
                      </div>

                      {/* Body */}
                      <p className="text-sm text-muted-foreground">{notice.body}</p>

                      {/* Dates */}
                      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                        <span>
                          Published: {formatDate(notice.publishedAt, "dd MMM yyyy HH:mm")}
                        </span>
                        {notice.expiresAt && (
                          <span>
                            Expires: {formatDate(notice.expiresAt, "dd MMM yyyy HH:mm")}
                          </span>
                        )}
                        {!notice.expiresAt && <span>Never expires</span>}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2">
                      {status === "active" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmExpire(notice)}
                          disabled={isLoading}
                        >
                          {isLoading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            "Expire Now"
                          )}
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setConfirmDelete(notice)}
                        disabled={isLoading}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Confirmation Dialogs */}
      <ConfirmDialog
        open={confirmExpire !== null}
        onOpenChange={(open) => !open && setConfirmExpire(null)}
        onConfirm={() => confirmExpire ? handleExpire(confirmExpire) : Promise.resolve()}
        title="Expire Notice"
        description={`Are you sure you want to expire "${confirmExpire?.title}"? It will no longer be visible to employees.`}
        confirmLabel="Expire"
      />

      <ConfirmDialog
        open={confirmDelete !== null}
        onOpenChange={(open) => !open && setConfirmDelete(null)}
        onConfirm={() => confirmDelete ? handleDelete(confirmDelete) : Promise.resolve()}
        title="Delete Notice"
        description={`Are you sure you want to delete "${confirmDelete?.title}"? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="destructive"
      />
    </div>
  );
}

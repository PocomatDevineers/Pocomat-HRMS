"use client";

import { Suspense, use, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, RotateCcw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { LeaveDocumentsSection } from "@/components/leave/LeaveDocumentsSection";
import { LeaveStatusBadge } from "@/components/leave/LeaveStatusBadge";
import { LeaveTimeline } from "@/components/leave/LeaveTimeline";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/pageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useLeaveRequest } from "@/hooks/useLeaveRequest";
import { getCurrentUser } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { getErrorMessage } from "@/lib/errorHelpers";
import {
  canCancelHint,
  canRevertApprovedHint,
  formatReasonCategory,
  getCancelDisabledReason,
  getRevertDeadline,
} from "@/lib/leaveRules";
import { POLICY } from "@/lib/policy";
import { leaveService } from "@/services/leaveService";

interface LeaveDetailPageProps {
  params: Promise<{ id: string }>;
}

const PAGE_CLASS = "space-y-6 p-4 md:p-6 lg:p-8";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className="mt-1 font-medium text-foreground">{children}</div>
    </div>
  );
}

function LeaveDetailContent({ params }: LeaveDetailPageProps) {
  const router = useRouter();
  const { id } = use(params);
  const currentUser = useCurrentUser() ?? getCurrentUser();

  const { data: request, loading, error, reload } = useLeaveRequest(id);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const backButton = (
    <Button variant="ghost" onClick={() => router.back()} className="gap-2">
      <ArrowLeft className="h-4 w-4" />
      Back
    </Button>
  );

  if (loading && !request) {
    return (
      <div className={PAGE_CLASS}>
        <div className="h-16 animate-pulse rounded-lg bg-muted" />
        <div className="h-[400px] animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }

  if (error) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader title="Leave Request" actions={backButton} />
        <ErrorState error={error} onRetry={reload} />
      </div>
    );
  }

  if (!request) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader title="Leave Request" actions={backButton} />
        <EmptyState message="Request not found" description="This leave request does not exist." />
      </div>
    );
  }

  const canCancel = canCancelHint(request, currentUser);
  const isRevert = canRevertApprovedHint(request, currentUser);
  const revertDeadline = getRevertDeadline(request);
  const cancelDisabledReason = !canCancel ? getCancelDisabledReason(request, currentUser) : "";

  const handleConfirmAction = async () => {
    try {
      await leaveService.cancelRequest(request.id);
      toast.success(isRevert ? "Approved leave reverted" : "Leave request cancelled");
      setConfirmOpen(false);
      reload();
    } catch (err) {
      if (
        typeof err === "object" &&
        err !== null &&
        "status" in err &&
        (err as { status: number }).status === 409
      ) {
        reload();
      }
      throw new Error(getErrorMessage(err));
    }
  };

  return (
    <div className={PAGE_CLASS}>
      <PageHeader
        title="Leave Request Details"
        description={`Request ID: ${request.id.slice(0, 8)}`}
        actions={backButton}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <CardTitle>{request.leaveType.name}</CardTitle>
                <LeaveStatusBadge status={request.status} />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Start date">{formatDate(request.startDate)}</Field>
                <Field label="End date">{formatDate(request.endDate)}</Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Duration">
                  {request.daysCount} {request.daysCount === 1 ? "day" : "days"}
                  {request.isHalfDay && " (half-day)"}
                </Field>
                <Field label="Reason category">
                  {formatReasonCategory(request.reasonCategory)}
                </Field>
              </div>

              {request.allocations && request.allocations.length > 0 && (
                <div>
                  <div className="text-sm text-muted-foreground">Monthly allocation</div>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {request.allocations.map((a) => (
                      <span
                        key={a.month}
                        className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground"
                      >
                        {a.month}: {a.days} {a.days === 1 ? "day" : "days"}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <Separator />

              <div>
                <div className="text-sm text-muted-foreground">Reason</div>
                <div className="mt-1 whitespace-pre-wrap wrap-break-word text-foreground">
                  {request.reason || (
                    <span className="text-muted-foreground">No reason provided</span>
                  )}
                </div>
              </div>

              {request.latestRemarks && (
                <>
                  <Separator />
                  <div>
                    <div className="text-sm text-muted-foreground">Latest remarks</div>
                    <div className="mt-1 whitespace-pre-wrap wrap-break-word text-foreground">
                      {request.latestRemarks}
                    </div>
                  </div>
                </>
              )}

              <Separator />

              <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                <div>
                  <span className="font-medium">Applied:</span>{" "}
                  {formatDate(request.createdAt, "MMM d, yyyy 'at' h:mm a")}
                </div>
                <div>
                  <span className="font-medium">Last updated:</span>{" "}
                  {formatDate(request.updatedAt, "MMM d, yyyy 'at' h:mm a")}
                </div>
              </div>
            </CardContent>
          </Card>

          <LeaveDocumentsSection
            request={request}
            currentUser={currentUser}
            onDocumentsChanged={reload}
          />

          <Card>
            <CardHeader>
              <CardTitle>History</CardTitle>
            </CardHeader>
            <CardContent>
              <LeaveTimeline request={request} />
            </CardContent>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Request actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {canCancel ? (
                <>
                  {isRevert && revertDeadline ? (
                    <p className="text-xs text-muted-foreground">
                      Approved leave can be reverted within {POLICY.leave.revertWindowHours}{" "}
                      hours of approval (until{" "}
                      {formatDate(revertDeadline, "MMM d, yyyy 'at' h:mm a")}).
                    </p>
                  ) : null}
                  <Button
                    variant={isRevert ? "destructive" : "outline"}
                    className="w-full"
                    onClick={() => setConfirmOpen(true)}
                  >
                    {isRevert ? (
                      <>
                        <RotateCcw className="mr-2 h-4 w-4" />
                        Revert Approved Leave
                      </>
                    ) : (
                      <>
                        <XCircle className="mr-2 h-4 w-4" />
                        Cancel Request
                      </>
                    )}
                  </Button>
                </>
              ) : (
                <p className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground" role="status">
                  {cancelDisabledReason || "No actions available for this request."}
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={isRevert ? "Revert approved leave?" : "Cancel leave request?"}
        description={
          isRevert
            ? `This will cancel your approved ${request.leaveType.name} request and restore the allocated days.`
            : `This will cancel your pending ${request.leaveType.name} request.`
        }
        confirmLabel={isRevert ? "Revert Leave" : "Cancel Request"}
        variant="destructive"
        onConfirm={handleConfirmAction}
      />
    </div>
  );
}

export default function LeaveDetailPage({ params }: LeaveDetailPageProps) {
  return (
    <Suspense fallback={<div className="p-4">Loading...</div>}>
      <LeaveDetailContent params={params} />
    </Suspense>
  );
}

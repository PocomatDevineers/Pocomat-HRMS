"use client";

import { Suspense, use } from "react";
import { useRouter } from "next/navigation";
import { format, parseISO } from "date-fns";
import { ArrowLeft } from "lucide-react";
import { LeaveDocumentsSection } from "@/components/leave/LeaveDocumentsSection";
import { LeaveStatusBadge } from "@/components/leave/LeaveStatusBadge";
import { LeaveTimeline } from "@/components/leave/LeaveTimeline";
import { ReviewPanel } from "@/components/leave/ReviewPanel";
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
import { formatReasonCategory } from "@/lib/leaveRules";

interface AdminRequestDetailPageProps {
  params: Promise<{ id: string }>;
}

const PAGE_CLASS = "space-y-6 p-4 md:p-6 lg:p-8";

// Local helper so this page does not depend on formatDate's second parameter
const formatDateTime = (iso: string) => format(parseISO(iso), "dd MMM yyyy, HH:mm");

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="ghost" onClick={onClick} className="h-11 gap-2 md:h-9">
      <ArrowLeft className="h-4 w-4" />
      Back
    </Button>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className="mt-1 font-medium text-foreground">{children}</div>
    </div>
  );
}

function AdminRequestDetailContent({ params }: AdminRequestDetailPageProps) {
  const router = useRouter();
  const { id } = use(params);

  const currentUser = useCurrentUser() ?? getCurrentUser();
  const { data: request, loading, error, reload } = useLeaveRequest(id);

  // `error` is typed unknown, so use a boolean rather than `error && ...`
  const hasError = error != null;
  const goBack = () => router.back();

  if (loading && !request) {
    return (
      <div className={PAGE_CLASS} aria-busy="true">
        <div className="h-16 animate-pulse rounded-xl bg-muted" />
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <div className="h-[500px] animate-pulse rounded-xl bg-muted" />
          </div>
          <div className="h-[500px] animate-pulse rounded-xl bg-muted" />
        </div>
      </div>
    );
  }

  if (hasError) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader title="Leave request" actions={<BackButton onClick={goBack} />} />
        <ErrorState error={error} onRetry={reload} />
      </div>
    );
  }

  if (!request) {
    return (
      <div className={PAGE_CLASS}>
        <PageHeader title="Leave request" actions={<BackButton onClick={goBack} />} />
        <EmptyState message="Request not found" description="This leave request does not exist." />
      </div>
    );
  }

  return (
    <div className={PAGE_CLASS}>
      <PageHeader
        title="Leave request details"
        description={`Request ID: ${request.id.slice(0, 8)}`}
        actions={<BackButton onClick={goBack} />}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main content */}
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <CardTitle>Request information</CardTitle>
                <LeaveStatusBadge status={request.status} />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Employee">{request.requester.fullName}</Field>
                <Field label="Employee ID">
                  <span className="font-mono text-sm">{request.requester.employeeId}</span>
                </Field>
              </div>

              <Separator />

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Leave type">{request.leaveType.name}</Field>
                <Field label="Duration">
                  {request.daysCount} {request.daysCount === 1 ? "day" : "days"}
                  {request.isHalfDay && " (half-day)"}
                </Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Start date">{formatDate(request.startDate)}</Field>
                <Field label="End date">{formatDate(request.endDate)}</Field>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Reason category">
                  {formatReasonCategory(request.reasonCategory)}
                </Field>
                {request.allocations && request.allocations.length > 0 ? (
                  <div>
                    <div className="text-sm text-muted-foreground">Monthly allocation</div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {request.allocations.map((a) => (
                        <span
                          key={a.month}
                          className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground"
                        >
                          {a.month}: {a.days}d
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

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
                  <span className="font-medium">Submitted:</span>{" "}
                  {formatDateTime(request.createdAt)}
                </div>
                <div>
                  <span className="font-medium">Last updated:</span>{" "}
                  {formatDateTime(request.updatedAt)}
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
              <CardTitle>Decision history</CardTitle>
            </CardHeader>
            <CardContent>
              <LeaveTimeline request={request} />
            </CardContent>
          </Card>
        </div>

        {/* Sidebar: review panel */}
        <div className="min-w-0">
          <ReviewPanel request={request} onUpdate={() => reload()} />
        </div>
      </div>
    </div>
  );
}

export default function AdminRequestDetailPage({ params }: AdminRequestDetailPageProps) {
  return (
    <Suspense fallback={<div className="p-4">Loading...</div>}>
      <AdminRequestDetailContent params={params} />
    </Suspense>
  );
}
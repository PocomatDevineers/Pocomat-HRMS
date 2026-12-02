"use client";

import { Suspense, use } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { LeaveDetailsDialog } from "@/components/leave/LeaveDetailsDialog";
import { LeaveDocumentsSection } from "@/components/leave/LeaveDocumentsSection";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/pageHeader";
import { Button } from "@/components/ui/button";
import { useLeaveRequest } from "@/hooks/useLeaveRequest";
import { getCurrentUser } from "@/lib/auth";
import { leaveService } from "@/services/leaveService";
import type { LeaveRequest } from "@/types/leave";

interface LeaveDetailPageProps {
  params: Promise<{ id: string }>;
}

const PAGE_CLASS = "space-y-6 p-4 md:p-6 lg:p-8";

function LeaveDetailContent({ params }: LeaveDetailPageProps) {
  const router = useRouter();
  const { id } = use(params);
  const currentUser = getCurrentUser();

  const { data: request, loading, error, reload } = useLeaveRequest(id);

  const backButton = (
    <Button variant="ghost" onClick={() => router.back()} className="gap-2">
      <ArrowLeft className="h-4 w-4" />
      Back
    </Button>
  );

  const handleCancel = async (req: LeaveRequest) => {
    try {
      await leaveService.cancelRequest(req.id);
      toast.success("Leave request cancelled");
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to cancel request");
    }
  };

  if (loading) {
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

  return (
    <div className={PAGE_CLASS}>
      <PageHeader
        title="Leave Request Details"
        description={`Request ID: ${request.id.slice(0, 8)}`}
        actions={backButton}
      />

      <LeaveDocumentsSection
        request={request}
        currentUser={currentUser}
        onDocumentsChanged={reload}
      />

      <LeaveDetailsDialog
        request={request}
        currentUser={currentUser}
        open={true}
        onOpenChange={(open) => {
          if (!open) router.back();
        }}
        onCancel={handleCancel}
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
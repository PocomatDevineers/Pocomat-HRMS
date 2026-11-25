"use client";

import { use } from "react";
import {leaveService} from "@/services/leaveService"
import {toast} from "sonner"
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/pageHeader";
import { LeaveDetailsDialog } from "@/components/leave/LeaveDetailsDialog";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useLeaveRequest } from "@/hooks/useLeaveRequest";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { getCurrentUser } from "@/lib/auth"; // adjust if your file has another name

interface LeaveDetailPageProps {
  params: Promise<{ id: string }>;
}

export default function LeaveDetailPage({ params }: LeaveDetailPageProps) {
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

  if (loading) {
    return (
      <div className="space-y-6 p-4 md:p-6 lg:p-8">
        <div className="h-16 animate-pulse rounded-lg bg-muted" />
        <div className="h-[400px] animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6 p-4 md:p-6 lg:p-8">
        <PageHeader title="Leave Request" actions={backButton} />
        <ErrorState error={error} onRetry={reload} />
      </div>
    );
  }

  if (!request) {
    return (
      <div className="space-y-6 p-4 md:p-6 lg:p-8">
        <PageHeader title="Leave Request" actions={backButton} />
        <EmptyState message="Request not found" description="This leave request does not exist." />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <PageHeader
        title="Leave Request Details"
        description={`Request ID: ${request.id.slice(0, 8)}`}
        actions={backButton}
      />

      <LeaveDetailsDialog
  request={request}
  currentUser={currentUser}
  open={true}
  onOpenChange={(open) => {
    if (!open) router.back();
  }}
  onCancel={async (req) => {
    try {
      await leaveService.cancelRequest(req.id);
      toast.success("Leave request cancelled");
      reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to cancel request");
    }
  }}
/>
    </div>
  );
}
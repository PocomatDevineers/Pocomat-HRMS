"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LeaveRequestForm } from "@/components/leave/LeaveRequestForm";
import { ErrorState } from "@/components/shared/ErrorState";
import { PageHeader } from "@/components/shared/pageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { getErrorMessage, getNonFieldError, mapFieldErrors } from "@/lib/errorHelpers";
import type { LeaveRequestFormValues } from "@/schemas/leaveSchema";
import { leaveService } from "@/services/leaveService";
import type { LeaveType } from "@/types/leave";

export default function ApplyLeavePage() {
  const router = useRouter();
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const loadLeaveTypes = async () => {
      try {
        const types = await leaveService.getLeaveTypes();
        setLeaveTypes(types);
      } catch (err) {
        setError(err instanceof Error ? err : new Error("Failed to load leave types"));
      } finally {
        setLoading(false);
      }
    };

    loadLeaveTypes();
  }, []);

  const handleSubmit = async (values: LeaveRequestFormValues, files: File[]) => {
    let request;
    try {
      request = await leaveService.createRequest({
        leaveTypeId: values.leaveTypeId,
        startDate: values.startDate,
        endDate: values.endDate,
        isHalfDay: values.isHalfDay,
        reasonCategory: values.reasonCategory,
        reason: values.reason,
      });
    } catch (err) {
      if (mapFieldErrors(err) || getNonFieldError(err)) throw err;
      toast.error(getErrorMessage(err));
      return;
    }

    if (files.length > 0) {
      for (const file of files) {
        try {
          await leaveService.uploadDocument(request.id, file);
        } catch (uploadErr) {
          toast.warning(
            `Leave submitted, but uploading ${file.name} failed: ${getErrorMessage(uploadErr)}`,
          );
        }
      }
    }

    toast.success("Leave request submitted successfully");
    router.push(`/employee/leave/history/${request.id}`);
  };

  if (loading) {
    return (
      <div className="space-y-6 p-4 md:p-6 lg:p-8">
        <PageHeader title="Apply for Leave" description="Submit a new leave request" />
        <div className="mx-auto max-w-3xl">
          <Card>
            <CardContent className="flex items-center justify-center p-12">
              <p className="text-muted-foreground">Loading...</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6 p-4 md:p-6 lg:p-8">
        <PageHeader title="Apply for Leave" description="Submit a new leave request" />
        <div className="mx-auto max-w-3xl">
          <ErrorState error={error} onRetry={() => window.location.reload()} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <PageHeader title="Apply for Leave" description="Submit a new leave request" />

      <div className="mx-auto max-w-3xl">
        <Card>
          <CardContent className="p-6">
            <LeaveRequestForm leaveTypes={leaveTypes} onSubmit={handleSubmit} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

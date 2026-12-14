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
<<<<<<< HEAD
import { leaveService } from "@/services/leaveService";
import type { LeaveType } from "@/types/leave";
=======
import { getNonFieldError, mapFieldErrors } from "@/lib/errorHelpers";
import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
>>>>>>> feature/leave-frontend

export default function ApplyLeavePage() {
  const router = useRouter();
  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [submitted, setSubmitted] = useState(false);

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

<<<<<<< HEAD
  const handleSubmit = async (values: LeaveRequestFormValues, files: File[]) => {
    const request = await leaveService.createRequest({
      leaveTypeId: values.leaveTypeId,
      startDate: values.startDate,
      endDate: values.endDate,
      isHalfDay: values.isHalfDay,
      reasonCategory: values.reasonCategory,
      reason: values.reason,
    });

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
=======
  const handleSubmit = async (values: LeaveRequestFormValues) => {
    console.log("Submitting leave request:", values);
    let request;
    try {
      request = await leaveService.createRequest({
        leaveTypeId: values.leaveTypeId,
        startDate: values.startDate,
        endDate: values.endDate,
        isHalfDay: values.isHalfDay,
        reason: values.reason,
      });
      console.log("Leave request created successfully:", request);
    } catch (err) {
      console.error("Failed to create leave request:", err);
      
      // Check if it's an authentication error
      if (err instanceof Error && err.message.includes("token")) {
        toast.error("Your session has expired. Please log in again.");
        setTimeout(() => {
          router.push("/login");
        }, 2000);
        return;
      }
      
      // Field errors go back to the form to display
      if (mapFieldErrors(err) || getNonFieldError(err)) throw err;
      toast.error("Couldn't submit your request. Please try again.");
      return;
    }

    setSubmitted(true);
    toast.success("Leave request submitted successfully");
    
    // Auto-redirect after 3 seconds
    setTimeout(() => {
      router.push("/employee/leave/history");
    }, 3000);
  };

  if (submitted) {
    return (
      <div className="space-y-6 p-4 md:p-6 lg:p-8">
        <PageHeader
          title="Leave Request Submitted"
          description="Your request has been sent for approval"
        />
        <div className="mx-auto max-w-3xl">
          <Card>
            <CardContent className="flex flex-col items-center justify-center p-12 text-center space-y-6">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
                <CheckCircle2 className="h-10 w-10 text-primary" />
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-bold">Request Submitted Successfully!</h2>
                <p className="text-muted-foreground max-w-md">
                  Your leave request has been submitted and is pending approval.
                  You'll be notified once it's reviewed.
                </p>
                <p className="text-sm text-muted-foreground pt-2">
                  Redirecting to your requests in 3 seconds...
                </p>
              </div>
              <div className="flex gap-3 pt-4">
                <Link href="/employee/leave">
                  <Button variant="outline">View Leave Balance</Button>
                </Link>
                <Link href="/employee/leave/history">
                  <Button>View My Requests</Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }
>>>>>>> feature/leave-frontend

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
<<<<<<< HEAD
          <ErrorState error={error} onRetry={() => window.location.reload()} />
=======
          <ErrorState
            error={error}
            onRetry={() => window.location.reload()}
          />
>>>>>>> feature/leave-frontend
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

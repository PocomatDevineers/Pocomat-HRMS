"use client";

import { use, Suspense, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/shared/pageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ReviewStatusBadge } from "@/components/performance/ReviewStatusBadge";
import { RatingDisplay } from "@/components/performance/RatingDisplay";
import { ManagerReviewForm } from "@/components/performance/ManagerReviewForm";
import { useReviewById } from "@/hooks/useReviewById";
import { performanceService } from "@/services/performanceService";
import { getErrorMessage } from "@/lib/errorHelpers";
import { ArrowLeft, Calendar, User, Mail, Loader2, CheckCircle2, X, Edit } from "lucide-react";
import { format } from "date-fns";
import type { SubmitManagerReviewPayload } from "@/types/performance";

function ManagerReviewDetailsContent({ id }: { id: string }) {
  const router = useRouter();
  const { data: review, loading, error, reload } = useReviewById(id);
  const [reviewing, setReviewing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (error) {
    return <ErrorState error={error} message="Failed to load review details" />;
  }

  if (loading || !review) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  async function handleSubmitManagerReview(payload: SubmitManagerReviewPayload) {
    setActionError(null);
    try {
      await performanceService.submitManagerReview(id, payload);
      setNotice("Manager review submitted successfully!");
      setReviewing(false);
      reload();

      // Redirect after delay
      setTimeout(() => {
        router.push("/admin/performance");
      }, 2000);
    } catch (err) {
      setActionError(getErrorMessage(err));
      throw err;
    }
  }

  const canReview =
    review.status === "self_review_submitted" || review.status === "manager_review_pending";
  const hasSubmittedManager = review.manager_submitted_at !== null;

  // If reviewing mode, show form
  if (reviewing) {
    return (
      <>
        <PageHeader
          title={`Review: ${review.employee.first_name} ${review.employee.last_name}`}
          description={review.cycle.name}
          breadcrumb={
            <Link
              href="/admin/performance"
              className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Team Reviews
            </Link>
          }
        />

        {actionError && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <X className="h-4 w-4 shrink-0" />
            <span className="flex-1">{actionError}</span>
            <button type="button" onClick={() => setActionError(null)} aria-label="Dismiss">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <ManagerReviewForm
          review={review}
          template={{
            id: review.template.id,
            name: review.template.name,
            description: "Standard performance review template",
            questions: [
              { id: "q1", question: "What were your key accomplishments this period?", type: "textarea" as const, required: true, order: 1 },
              { id: "q2", question: "What challenges did you face?", type: "textarea" as const, required: true, order: 2 },
              { id: "q3", question: "Rate your technical skills", type: "rating" as const, required: true, order: 3 },
              { id: "q4", question: "Rate your communication and teamwork", type: "rating" as const, required: true, order: 4 },
              { id: "q5", question: "What are your goals for the next period?", type: "textarea" as const, required: true, order: 5 },
            ],
            is_active: true,
            created_at: "2024-01-01T00:00:00Z",
            updated_at: "2024-01-01T00:00:00Z",
          }}
          onSubmit={handleSubmitManagerReview}
          onCancel={() => setReviewing(false)}
        />
      </>
    );
  }

  // Otherwise, show read-only view
  return (
    <>
      <PageHeader
        title={`${review.employee.first_name} ${review.employee.last_name}'s Performance Review`}
        description={review.cycle.name}
        breadcrumb={
          <Link
            href="/admin/performance"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Team Reviews
          </Link>
        }
        actions={
          canReview && (
            <Button onClick={() => setReviewing(true)}>
              <Edit className="mr-2 h-4 w-4" />
              {hasSubmittedManager ? "Edit Manager Review" : "Complete Review"}
            </Button>
          )
        }
      />

      {/* Notifications */}
      {notice && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-primary/20 bg-secondary/70 px-4 py-3 text-sm font-medium text-primary">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="flex-1">{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="space-y-6">
        {/* Employee Info Card */}
        <Card className="p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                Employee Information
              </h3>
              <ReviewStatusBadge status={review.status} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <User className="h-4 w-4" />
                  <span>Employee</span>
                </div>
                <p className="text-sm font-medium">
                  {review.employee.first_name} {review.employee.last_name}
                </p>
                <p className="text-xs text-muted-foreground">ID: {review.employee.employee_id}</p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Mail className="h-4 w-4" />
                  <span>Email</span>
                </div>
                <p className="text-sm font-medium">{review.employee.email}</p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  <span>Review Period End</span>
                </div>
                <p className="text-sm font-medium">
                  {format(new Date(review.cycle.end_date), "MMM d, yyyy")}
                </p>
              </div>
            </div>
          </div>
        </Card>

        {/* Ratings Summary */}
        {(review.self_rating || review.manager_rating || review.final_rating) && (
          <Card className="p-6">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Performance Ratings
            </h3>
            <div className="grid gap-6 sm:grid-cols-3">
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Employee Self Rating</p>
                <RatingDisplay rating={review.self_rating} size="md" showValue />
              </div>
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Manager Rating</p>
                <RatingDisplay rating={review.manager_rating} size="md" showValue />
              </div>
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Final Rating</p>
                <RatingDisplay rating={review.final_rating} size="lg" showValue />
              </div>
            </div>
          </Card>
        )}

        {/* Employee Self Assessment */}
        {review.self_submitted_at && (
          <Card className="p-6">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Employee Self Assessment
            </h3>
            <div className="space-y-6">
              {review.self_assessment.map((answer, index) => (
                <div key={index} className="space-y-2">
                  <p className="text-sm font-medium">Question {index + 1}</p>
                  <div className="rounded-lg bg-muted/50 p-4">
                    <p className="text-sm">
                      {typeof answer.answer === "number" ? (
                        <RatingDisplay rating={answer.answer as any} size="sm" showValue />
                      ) : (
                        answer.answer
                      )}
                    </p>
                  </div>
                </div>
              ))}

              {review.self_comments && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Employee Comments</p>
                  <div className="rounded-lg bg-muted/50 p-4">
                    <p className="text-sm whitespace-pre-wrap">{review.self_comments}</p>
                  </div>
                </div>
              )}

              <p className="text-xs text-muted-foreground">
                Submitted on {format(new Date(review.self_submitted_at), "MMM d, yyyy 'at' h:mm a")}
              </p>
            </div>
          </Card>
        )}

        {/* Manager Feedback */}
        {hasSubmittedManager && (
          <Card className="p-6 border-primary/50">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Your Manager Feedback
            </h3>
            <div className="space-y-6">
              {review.manager_assessment.map((answer, index) => (
                <div key={index} className="space-y-2">
                  <p className="text-sm font-medium">Question {index + 1}</p>
                  <div className="rounded-lg bg-primary/5 border border-primary/20 p-4">
                    <p className="text-sm">
                      {typeof answer.answer === "number" ? (
                        <RatingDisplay rating={answer.answer as any} size="sm" showValue />
                      ) : (
                        answer.answer
                      )}
                    </p>
                  </div>
                </div>
              ))}

              {review.manager_comments && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Manager Comments</p>
                  <div className="rounded-lg bg-primary/5 border border-primary/20 p-4">
                    <p className="text-sm whitespace-pre-wrap">{review.manager_comments}</p>
                  </div>
                </div>
              )}

              <p className="text-xs text-muted-foreground">
                Reviewed on {format(new Date(review.manager_submitted_at!), "MMM d, yyyy 'at' h:mm a")}
              </p>
            </div>
          </Card>
        )}
      </div>
    </>
  );
}

export default function ManagerReviewDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="p-4 sm:p-6 md:p-8">
      <Suspense
        fallback={
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        }
      >
        <ManagerReviewDetailsWrapper params={params} />
      </Suspense>
    </div>
  );
}

function ManagerReviewDetailsWrapper({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <ManagerReviewDetailsContent id={id} />;
}

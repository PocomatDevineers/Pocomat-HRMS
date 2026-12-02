"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/shared/pageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ReviewStatusBadge } from "@/components/performance/ReviewStatusBadge";
import { RatingDisplay } from "@/components/performance/RatingDisplay";
import { useTeamReviews } from "@/hooks/useTeamReviews";
import { FileText, Loader2, Calendar, User, ArrowRight, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import type { ReviewStatus } from "@/types/performance";

function TeamReviewsContent({ statusFilter }: { statusFilter: ReviewStatus | "" }) {
  const { data, loading, error } = useTeamReviews({ status: statusFilter || undefined });

  if (error) {
    return <ErrorState error={error} message="Failed to load team reviews" />;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!data || data.results.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        message="No team reviews found"
        description={
          statusFilter
            ? "No reviews match the selected status."
            : "No team member reviews available."
        }
      />
    );
  }

  // Count pending reviews
  const pendingCount = data.results.filter(
    (r) => r.status === "self_review_submitted" || r.status === "manager_review_pending"
  ).length;

  return (
    <>
      {pendingCount > 0 && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-orange-500/20 bg-orange-500/10 px-4 py-3 text-sm text-orange-700 dark:text-orange-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            You have {pendingCount} review{pendingCount > 1 ? "s" : ""} pending your feedback
          </span>
        </div>
      )}

      <div className="space-y-4">
        {data.results.map((review) => {
          const needsAction =
            review.status === "self_review_submitted" || review.status === "manager_review_pending";

          return (
            <Card
              key={review.id}
              className={`p-6 transition-shadow ${
                needsAction ? "border-orange-500/50 bg-orange-500/5" : "hover:shadow-md"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 space-y-3">
                  {/* Header */}
                  <div className="flex items-center gap-3">
                    <h3 className="text-lg font-semibold">
                      {review.employee.first_name} {review.employee.last_name}
                    </h3>
                    <ReviewStatusBadge status={review.status} />
                    {needsAction && (
                      <span className="text-xs font-medium text-orange-600 dark:text-orange-400">
                        Action Required
                      </span>
                    )}
                  </div>

                  {/* Info Grid */}
                  <div className="grid gap-3 sm:grid-cols-2 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <FileText className="h-4 w-4" />
                      <span>{review.cycle.name}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      <span>Due: {format(new Date(review.cycle.end_date), "MMM d, yyyy")}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <User className="h-4 w-4" />
                      <span>{review.employee.email}</span>
                    </div>
                  </div>

                  {/* Ratings */}
                  {(review.self_rating || review.manager_rating || review.final_rating) && (
                    <div className="flex flex-wrap items-center gap-6 pt-2 border-t">
                      {review.self_rating && (
                        <div className="space-y-1">
                          <p className="text-xs text-muted-foreground">Self Rating</p>
                          <RatingDisplay rating={review.self_rating} size="sm" showValue />
                        </div>
                      )}
                      {review.manager_rating && (
                        <div className="space-y-1">
                          <p className="text-xs text-muted-foreground">Your Rating</p>
                          <RatingDisplay rating={review.manager_rating} size="sm" showValue />
                        </div>
                      )}
                      {review.final_rating && (
                        <div className="space-y-1">
                          <p className="text-xs text-muted-foreground">Final Rating</p>
                          <RatingDisplay rating={review.final_rating} size="sm" showValue />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Button */}
                <Link href={`/admin/performance/${review.id}`}>
                  <Button variant={needsAction ? "default" : "outline"} size="sm">
                    {needsAction ? "Review Now" : "View Details"}
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}

export default function ManagerPerformancePage() {
  const [statusFilter, setStatusFilter] = useState<ReviewStatus | "">("");

  const statuses: Array<{ value: ReviewStatus | ""; label: string }> = [
    { value: "", label: "All Statuses" },
    { value: "self_review_submitted", label: "Pending My Review" },
    { value: "completed", label: "Completed" },
    { value: "not_started", label: "Not Started" },
    { value: "self_review_pending", label: "Employee Not Started" },
  ];

  return (
    <div className="p-4 sm:p-6 md:p-8">
      <PageHeader
        title="Team Performance Reviews"
        description="Review and provide feedback on team member performance"
        actions={
          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ReviewStatus | "")}
              className="rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {statuses.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        }
      />

      <Suspense
        fallback={
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        }
      >
        <TeamReviewsContent statusFilter={statusFilter} />
      </Suspense>
    </div>
  );
}

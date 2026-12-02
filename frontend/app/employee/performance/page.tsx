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
import { useMyReviews } from "@/hooks/useMyReviews";
import { FileText, Loader2, Calendar, User, ArrowRight } from "lucide-react";
import { format } from "date-fns";
import type { ReviewStatus } from "@/types/performance";

function ReviewsContent({ statusFilter }: { statusFilter: ReviewStatus | "" }) {
  const { data, loading, error } = useMyReviews({ status: statusFilter || undefined });

  if (error) {
    return <ErrorState error={error} message="Failed to load reviews" />;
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
        message="No reviews found"
        description={
          statusFilter
            ? "No reviews match the selected status."
            : "You don't have any performance reviews yet."
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      {data.results.map((review) => (
        <Card key={review.id} className="p-6 hover:shadow-md transition-shadow">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 space-y-3">
              {/* Header */}
              <div className="flex items-center gap-3">
                <h3 className="text-lg font-semibold">{review.cycle.name}</h3>
                <ReviewStatusBadge status={review.status} />
              </div>

              {/* Info Grid */}
              <div className="grid gap-3 sm:grid-cols-2 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  <span>Due: {format(new Date(review.cycle.end_date), "MMM d, yyyy")}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <User className="h-4 w-4" />
                  <span>
                    Manager: {review.manager.first_name} {review.manager.last_name}
                  </span>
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
                      <p className="text-xs text-muted-foreground">Manager Rating</p>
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
            <Link href={`/employee/performance/${review.id}`}>
              <Button variant="outline" size="sm">
                View Details
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
        </Card>
      ))}
    </div>
  );
}

export default function EmployeePerformancePage() {
  const [statusFilter, setStatusFilter] = useState<ReviewStatus | "">("");

  const statuses: Array<{ value: ReviewStatus | ""; label: string }> = [
    { value: "", label: "All Statuses" },
    { value: "not_started", label: "Not Started" },
    { value: "self_review_pending", label: "Pending Self Review" },
    { value: "self_review_submitted", label: "Self Review Submitted" },
    { value: "manager_review_pending", label: "Pending Manager Review" },
    { value: "completed", label: "Completed" },
  ];

  return (
    <div className="p-4 sm:p-6 md:p-8">
      <PageHeader
        title="My Performance Reviews"
        description="View and complete your performance reviews"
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
        <ReviewsContent statusFilter={statusFilter} />
      </Suspense>
    </div>
  );
}

"use client";

import { useState } from "react";
import { CheckCircle2, Lightbulb, X, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DataPagination } from "@/components/shared/DataPagination";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { ProposalStatusBadge } from "@/components/proposals/ProposalStatusBadge";
import { useAllProposals } from "@/hooks/useProposals";
import { getCurrentUser } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errorHelpers";
import { proposalService } from "@/services/proposalService";
import { formatDate } from "@/lib/dates";
import type { ProjectProposal, ProposalListParams, ReviewProposalPayload } from "@/types/proposal";
import { Card, CardContent } from "@/components/ui/card";

const defaultFilters: ProposalListParams = { page: 1, pageSize: 20 };

export default function AdminProposalsPage() {
  const currentUser = getCurrentUser();
  const [filters, setFilters] = useState<ProposalListParams>(defaultFilters);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [reviewingProposal, setReviewingProposal] = useState<ProjectProposal | null>(null);
  const [reviewStatus, setReviewStatus] = useState<"approved" | "rejected">("approved");
  const [reviewComment, setReviewComment] = useState("");
  const [actionPending, setActionPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { data, loading, error, reload } = useAllProposals(filters);
  const proposals = data?.results ?? [];
  
  if (!currentUser) {
    return <ErrorState message="Authentication required" onRetry={() => window.location.href = "/login"} />;
  }

  function openReviewDialog(proposal: ProjectProposal) {
    setReviewingProposal(proposal);
    setReviewStatus("approved");
    setReviewComment("");
    setReviewDialogOpen(true);
  }

  async function handleReview() {
    if (!reviewingProposal || !currentUser) return;

    setActionPending(true);
    setActionError(null);
    try {
      const payload: ReviewProposalPayload = {
        status: reviewStatus,
        comment: reviewComment.trim() || undefined,
      };

      await proposalService.reviewProposal(reviewingProposal.id, payload, {
        id: currentUser.id,
        email: currentUser.email,
        employeeId: currentUser.employeeId,
        firstName: currentUser.firstName ?? "",
        lastName: currentUser.lastName ?? "",
        fullName: currentUser.fullName,
      });

      setNotice(
        reviewStatus === "approved"
          ? `Proposal "${reviewingProposal.title}" approved!`
          : `Proposal "${reviewingProposal.title}" rejected.`,
      );
      setReviewDialogOpen(false);
      setReviewingProposal(null);
      reload();
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setActionPending(false);
    }
  }

  // Count by status
  const pendingCount = proposals.filter((p) => p.status === "pending").length;
  const approvedCount = proposals.filter((p) => p.status === "approved").length;
  const rejectedCount = proposals.filter((p) => p.status === "rejected").length;

  return (
    <div className="p-4 sm:p-6 md:p-8">
      {/* Header */}
      <div className="mb-6">
        <div className="mb-2 flex items-center gap-2 text-sm font-medium text-primary">
          <Lightbulb className="h-4 w-4" />
          Management Panel
        </div>
        <h1 className="text-2xl font-bold text-foreground sm:text-3xl">Project Proposals</h1>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">
          Review project ideas submitted by employees and decide which ones to approve.
        </p>
      </div>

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

      {actionError && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <X className="h-4 w-4 shrink-0" />
          <span className="flex-1">{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Stats */}
      {!loading && !error && (
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-primary">{pendingCount}</div>
              <div className="text-sm text-muted-foreground">Pending Review</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-foreground">{approvedCount}</div>
              <div className="text-sm text-muted-foreground">Approved</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-2xl font-bold text-muted-foreground">{rejectedCount}</div>
              <div className="text-sm text-muted-foreground">Rejected</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filter */}
      <div className="mb-4">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <Label htmlFor="status-filter" className="text-sm">
            Filter by Status
          </Label>
          <Select
            value={filters.status ?? ""}
            onValueChange={(value) =>
              setFilters({ ...filters, status: value as ProposalListParams["status"], page: 1 })
            }
          >
            <SelectTrigger id="status-filter" className="h-9 w-48">
              <SelectValue placeholder="All" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="approved">Approved</SelectItem>
              <SelectItem value="rejected">Rejected</SelectItem>
              <SelectItem value="withdrawn">Withdrawn</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Content */}
      {loading && (
        <div className="flex min-h-64 items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 text-sm text-muted-foreground">
          Loading proposals...
        </div>
      )}

      {!loading && Boolean(error) && <ErrorState error={error} onRetry={reload} />}

      {!loading && !error && proposals.length === 0 && (
        <EmptyState
          icon={Lightbulb}
          message="No proposals found"
          description="Employees haven't submitted any project proposals yet."
        />
      )}

      {!loading && !error && proposals.length > 0 && (
        <>
          <div className="space-y-3">
            {proposals.map((proposal) => (
              <Card key={proposal.id} className="border-border/80">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold text-foreground">{proposal.title}</h3>
                        <ProposalStatusBadge status={proposal.status} />
                      </div>

                      <p className="mb-1 text-sm text-muted-foreground">
                        Proposed by{" "}
                        <span className="font-medium text-foreground">{proposal.proposedBy.fullName}</span>{" "}
                        • {formatDate(proposal.submittedAt, "MMM d, yyyy")}
                      </p>

                      <p className="mb-3 text-sm text-muted-foreground line-clamp-2">
                        {proposal.description}
                      </p>

                      <div className="mb-3 space-y-1 text-sm">
                        <p>
                          <span className="font-medium text-foreground">Goals:</span>{" "}
                          <span className="text-muted-foreground">{proposal.goals}</span>
                        </p>
                        <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                          <span>Duration: {proposal.estimatedDuration}</span>
                          {proposal.estimatedStartDate && (
                            <span>Start: {formatDate(proposal.estimatedStartDate, "MMM d, yyyy")}</span>
                          )}
                          {proposal.requiredSkills.length > 0 && (
                            <span>Skills: {proposal.requiredSkills.join(", ")}</span>
                          )}
                        </div>
                      </div>

                      {proposal.reviewComment && (
                        <div
                          className={`rounded-lg border p-3 text-sm ${
                            proposal.status === "approved"
                              ? "border-secondary bg-secondary/40 text-foreground"
                              : "border-destructive/20 bg-destructive/5 text-destructive"
                          }`}
                        >
                          <p className="mb-1 text-xs font-semibold uppercase tracking-wider opacity-70">
                            Your Feedback
                          </p>
                          <p>{proposal.reviewComment}</p>
                          <p className="mt-1 text-xs opacity-70">
                            {formatDate(proposal.reviewedAt ?? "", "MMM d, yyyy")}
                          </p>
                        </div>
                      )}
                    </div>

                    {proposal.status === "pending" && (
                      <Button size="sm" onClick={() => openReviewDialog(proposal)}>
                        Review
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="mt-4">
            <DataPagination
              page={data?.page ?? 1}
              pageSize={data?.pageSize ?? 20}
              count={data?.count ?? 0}
              onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
            />
          </div>
        </>
      )}

      {/* Review Dialog */}
      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Review Proposal</DialogTitle>
            <DialogDescription>
              {reviewingProposal && `"${reviewingProposal.title}" by ${reviewingProposal.proposedBy.fullName}`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="review-decision">Decision</Label>
              <Select
                value={reviewStatus}
                onValueChange={(value) => setReviewStatus(value as "approved" | "rejected")}
              >
                <SelectTrigger id="review-decision">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="approved">
                    <div>
                      <p className="font-medium">Approve</p>
                      <p className="text-xs text-muted-foreground">This proposal can move forward</p>
                    </div>
                  </SelectItem>
                  <SelectItem value="rejected">
                    <div>
                      <p className="font-medium">Reject</p>
                      <p className="text-xs text-muted-foreground">This proposal needs more work or doesn't fit</p>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="review-comment">Feedback {reviewStatus === "rejected" && <span className="text-destructive">*</span>}</Label>
              <Textarea
                id="review-comment"
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder={
                  reviewStatus === "approved"
                    ? "Optional: Share why this is a good idea..."
                    : "Required: Explain what needs to change or why it doesn't fit..."
                }
                rows={4}
              />
              {reviewStatus === "rejected" && !reviewComment.trim() && (
                <p className="text-xs text-muted-foreground">Feedback is required when rejecting a proposal</p>
              )}
            </div>

            {actionError && (
              <div className="rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-sm text-destructive">
                {actionError}
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setReviewDialogOpen(false)}
              disabled={actionPending}
            >
              Cancel
            </Button>
            <Button
              onClick={handleReview}
              disabled={actionPending || (reviewStatus === "rejected" && !reviewComment.trim())}
            >
              {actionPending ? "Submitting..." : `${reviewStatus === "approved" ? "Approve" : "Reject"} Proposal`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

"use client";

import { useState } from "react";
import { CheckCircle2, Lightbulb, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DataPagination } from "@/components/shared/DataPagination";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { ProposalForm } from "@/components/proposals/ProposalForm";
import { ProposalStatusBadge } from "@/components/proposals/ProposalStatusBadge";
import { useMyProposals } from "@/hooks/useProposals";
import { getCurrentUser } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errorHelpers";
import { proposalService } from "@/services/proposalService";
import { formatDate } from "@/lib/dates";
import type { CreateProposalPayload, ProjectProposal, ProposalListParams } from "@/types/proposal";
import { Card, CardContent } from "@/components/ui/card";

const defaultFilters: ProposalListParams = { page: 1, pageSize: 20 };

export default function MyProposalsPage() {
  const currentUser = getCurrentUser();
  const [filters, setFilters] = useState<ProposalListParams>(defaultFilters);
  const [formOpen, setFormOpen] = useState(false);
  const [actionPending, setActionPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const { data, loading, error, reload } = useMyProposals(filters, currentUser?.id ?? "");
  
  if (!currentUser) {
    return null;
  }
  
  const proposals = data?.results ?? [];

  async function handleCreate(values: CreateProposalPayload) {
    setActionPending(true);
    setActionError(null);
    try {
      await proposalService.createProposal(values, {
        id: currentUser.id,
        email: currentUser.email,
        employeeId: currentUser.employeeId,
        firstName: currentUser.firstName ?? "",
        lastName: currentUser.lastName ?? "",
        fullName: currentUser.fullName,
      });
      setNotice("Proposal submitted successfully! Waiting for review.");
      setFormOpen(false);
      reload();
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setActionPending(false);
    }
  }

  async function handleWithdraw(proposal: ProjectProposal) {
    if (!confirm(`Withdraw proposal "${proposal.title}"?`)) return;

    setActionPending(true);
    setActionError(null);
    try {
      await proposalService.withdrawProposal(proposal.id);
      setNotice("Proposal withdrawn.");
      reload();
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setActionPending(false);
    }
  }

  return (
    <div className="p-4 sm:p-6 md:p-8">
      {/* Header */}
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-primary">
            <Lightbulb className="h-4 w-4" />
            Project Proposals
          </div>
          <h1 className="text-2xl font-bold text-foreground sm:text-3xl">My Proposals</h1>
          <p className="mt-2 text-sm text-muted-foreground sm:text-base">
            Submit project ideas and track their approval status.
          </p>
        </div>
        <Button onClick={() => setFormOpen(true)} className="shrink-0">
          <Plus className="mr-2 h-4 w-4" />
          New Proposal
        </Button>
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
          message="No proposals yet"
          description="Have a great project idea? Submit your first proposal and get it reviewed by managers."
          action={
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Submit a Proposal
            </Button>
          }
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

                      <p className="mb-3 text-sm text-muted-foreground line-clamp-2">
                        {proposal.description}
                      </p>

                      <div className="mb-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
                        <span>Duration: {proposal.estimatedDuration}</span>
                        <span>Submitted: {formatDate(proposal.submittedAt, "MMM d, yyyy")}</span>
                        {proposal.requiredSkills.length > 0 && (
                          <span>Skills: {proposal.requiredSkills.join(", ")}</span>
                        )}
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
                            Reviewer Feedback
                          </p>
                          <p>{proposal.reviewComment}</p>
                          <p className="mt-1 text-xs opacity-70">
                            — {proposal.reviewedBy?.fullName} •{" "}
                            {formatDate(proposal.reviewedAt ?? "", "MMM d, yyyy")}
                          </p>
                        </div>
                      )}
                    </div>

                    {proposal.status === "pending" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleWithdraw(proposal)}
                        disabled={actionPending}
                      >
                        Withdraw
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

      {/* Create Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Submit a Project Proposal</DialogTitle>
            <DialogDescription>
              Share your project idea with management. Include enough detail to help them understand the
              value and feasibility.
            </DialogDescription>
          </DialogHeader>
          <ProposalForm
            onSubmit={handleCreate}
            onCancel={() => setFormOpen(false)}
            submitting={actionPending}
            error={actionError}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

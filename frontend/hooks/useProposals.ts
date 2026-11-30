import { useCallback } from "react";
import { useAsync } from "@/hooks/useAsync";
import { proposalService } from "@/services/proposalService";
import type { PaginatedProposals, ProposalListParams, ProjectProposal } from "@/types/proposal";

export function useMyProposals(params: ProposalListParams = {}, currentUserId?: string) {
  const { page, pageSize, status } = params;

  const fetcher = useCallback(
    () => proposalService.getMyProposals({ page, pageSize, status }, currentUserId),
    [page, pageSize, status, currentUserId],
  );

  return useAsync<PaginatedProposals>(fetcher);
}

export function useAllProposals(params: ProposalListParams = {}) {
  const { page, pageSize, status } = params;

  const fetcher = useCallback(
    () => proposalService.getAllProposals({ page, pageSize, status }),
    [page, pageSize, status],
  );

  return useAsync<PaginatedProposals>(fetcher);
}

export function useProposal(id: string) {
  const fetcher = useCallback(() => proposalService.getProposal(id), [id]);
  return useAsync<ProjectProposal>(fetcher, !id);
}

// MOCK ONLY: Project proposal service (backend doesn't support this yet)
// When backend adds proposal support, integrate with real API endpoints

import { ApiError } from "@/lib/api";
import {
  getMockProposals,
  mockAdmin,
  mockEmployeeUser,
  setMockProposals,
} from "@/mocks/proposalMockApi";
import type {
  CreateProposalPayload,
  PaginatedProposals,
  ProjectProposal,
  ProposalListParams,
  ProposalUser,
  ReviewProposalPayload,
} from "@/types/proposal";

function filterProposals(
  proposals: ProjectProposal[],
  params: ProposalListParams,
): ProjectProposal[] {
  return proposals.filter((p) => {
    if (params.status && p.status !== params.status) return false;
    return true;
  });
}

function paginateProposals(
  proposals: ProjectProposal[],
  params: ProposalListParams,
): PaginatedProposals {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 20;
  const start = (page - 1) * pageSize;
  const end = start + pageSize;

  return {
    results: proposals.slice(start, end),
    count: proposals.length,
    page,
    pageSize,
  };
}

function touch(proposal: ProjectProposal): ProjectProposal {
  return { ...proposal, updatedAt: new Date().toISOString() };
}

export const proposalService = {
  /** Get my submitted proposals */
  async getMyProposals(
    params: ProposalListParams = {},
    currentUserId: string = mockEmployeeUser.id,
  ): Promise<PaginatedProposals> {
    const mine = getMockProposals().filter((p) => p.proposedBy.id === currentUserId);
    const filtered = filterProposals(mine, params);
    return paginateProposals(filtered, params);
  },

  /** Get all proposals (admin/manager view) */
  async getAllProposals(params: ProposalListParams = {}): Promise<PaginatedProposals> {
    const filtered = filterProposals(getMockProposals(), params);
    return paginateProposals(filtered, params);
  },

  /** Get single proposal by ID */
  async getProposal(id: string): Promise<ProjectProposal> {
    const found = getMockProposals().find((p) => p.id === id);
    if (!found) throw new ApiError(404, "Proposal not found.");
    return found;
  },

  /** Create a new proposal */
  async createProposal(
    payload: CreateProposalPayload,
    proposer: ProposalUser = mockEmployeeUser,
  ): Promise<ProjectProposal> {
    const proposals = getMockProposals();

    if (!payload.title.trim()) {
      throw new ApiError(400, "Title is required.");
    }
    if (!payload.description.trim()) {
      throw new ApiError(400, "Description is required.");
    }
    if (!payload.goals.trim()) {
      throw new ApiError(400, "Goals are required.");
    }
    if (!payload.estimatedDuration.trim()) {
      throw new ApiError(400, "Estimated duration is required.");
    }

    const now = new Date().toISOString();
    const created: ProjectProposal = {
      id: `60000000-0000-0000-0000-${Date.now().toString().padStart(12, "0")}`,
      title: payload.title.trim(),
      description: payload.description.trim(),
      goals: payload.goals.trim(),
      estimatedStartDate: payload.estimatedStartDate ?? null,
      estimatedDuration: payload.estimatedDuration.trim(),
      requiredSkills: payload.requiredSkills,
      proposedBy: proposer,
      status: "pending",
      submittedAt: now,
      reviewedAt: null,
      reviewedBy: null,
      reviewComment: null,
      createdAt: now,
      updatedAt: now,
    };

    setMockProposals([created, ...proposals]);
    return created;
  },

  /** Withdraw a pending proposal */
  async withdrawProposal(id: string): Promise<ProjectProposal> {
    const proposals = getMockProposals();
    const index = proposals.findIndex((p) => p.id === id);
    if (index < 0) throw new ApiError(404, "Proposal not found.");

    if (proposals[index].status !== "pending") {
      throw new ApiError(409, "Only pending proposals can be withdrawn.");
    }

    const withdrawn = touch({
      ...proposals[index],
      status: "withdrawn",
    });

    proposals[index] = withdrawn;
    setMockProposals(proposals);
    return withdrawn;
  },

  /** Review a proposal (approve/reject) - admin/manager only */
  async reviewProposal(
    id: string,
    payload: ReviewProposalPayload,
    reviewer: ProposalUser = mockAdmin,
  ): Promise<ProjectProposal> {
    const proposals = getMockProposals();
    const index = proposals.findIndex((p) => p.id === id);
    if (index < 0) throw new ApiError(404, "Proposal not found.");

    if (proposals[index].status !== "pending") {
      throw new ApiError(409, "Only pending proposals can be reviewed.");
    }

    const now = new Date().toISOString();
    const reviewed = touch({
      ...proposals[index],
      status: payload.status,
      reviewedAt: now,
      reviewedBy: reviewer,
      reviewComment: payload.comment?.trim() ?? null,
    });

    proposals[index] = reviewed;
    setMockProposals(proposals);
    return reviewed;
  },
};

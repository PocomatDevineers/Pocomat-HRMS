// MOCK ONLY: Project proposal types (backend doesn't have this yet)
// Proposals allow employees to suggest projects for manager/admin approval

export type ProposalStatus = "pending" | "approved" | "rejected" | "withdrawn";

export interface ProposalUser {
  id: string;
  email: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  fullName: string;
}

export interface ProjectProposal {
  id: string;
  title: string;
  description: string;
  goals: string;
  estimatedStartDate: string | null; // yyyy-MM-dd
  estimatedDuration: string; // e.g., "3 months", "6 weeks"
  requiredSkills: string[];
  proposedBy: ProposalUser;
  status: ProposalStatus;
  submittedAt: string;
  reviewedAt: string | null;
  reviewedBy: ProposalUser | null;
  reviewComment: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProposalPayload {
  title: string;
  description: string;
  goals: string;
  estimatedStartDate?: string | null;
  estimatedDuration: string;
  requiredSkills: string[];
}

export interface ReviewProposalPayload {
  status: "approved" | "rejected";
  comment?: string;
}

export interface ProposalListParams {
  status?: ProposalStatus | "";
  page?: number;
  pageSize?: number;
}

export interface PaginatedProposals {
  results: ProjectProposal[];
  count: number;
  page: number;
  pageSize: number;
}

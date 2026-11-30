// MOCK ONLY: Project proposal mock data (backend doesn't support this yet)

import { format, subDays } from "date-fns";
import type { ProjectProposal, ProposalUser } from "@/types/proposal";

const day = (offset: number) => format(subDays(new Date(), offset), "yyyy-MM-dd");
const at = (offset: number, hour = 9) => {
  const d = subDays(new Date(), offset);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

export const mockEmployeeUser: ProposalUser = {
  id: "10000000-0000-0000-0000-000000000001",
  email: "sneha.gurung@pocomat.com",
  employeeId: "EMP0001",
  firstName: "Sneha",
  lastName: "Gurung",
  fullName: "Sneha Gurung",
};

export const mockAdmin: ProposalUser = {
  id: "00000000-0000-0000-0000-000000000001",
  email: "mamata@pocomat.com",
  employeeId: "EMP0000",
  firstName: "Mamata",
  lastName: "Thapa",
  fullName: "Mamata Thapa",
};

export const mockColleague: ProposalUser = {
  id: "10000000-0000-0000-0000-000000000002",
  email: "anish.raman@pocomat.com",
  employeeId: "EMP0002",
  firstName: "Anish",
  lastName: "Raman",
  fullName: "Anish Raman",
};

export const mockProposals: ProjectProposal[] = [
  {
    id: "60000000-0000-0000-0000-000000000001",
    title: "Employee Self-Service Portal",
    description: "Build a comprehensive self-service portal where employees can manage their profiles, view payslips, update personal information, and access company resources without HR intervention.",
    goals: "Reduce HR workload by 40%, improve employee satisfaction, provide 24/7 access to essential information.",
    estimatedStartDate: day(-30),
    estimatedDuration: "4 months",
    requiredSkills: ["React", "Node.js", "PostgreSQL", "Authentication"],
    proposedBy: mockEmployeeUser,
    status: "approved",
    submittedAt: at(10, 9),
    reviewedAt: at(8, 14),
    reviewedBy: mockAdmin,
    reviewComment: "Great idea! This aligns with our Q1 goals. Let's proceed with planning.",
    createdAt: at(10, 9),
    updatedAt: at(8, 14),
  },
  {
    id: "60000000-0000-0000-0000-000000000002",
    title: "Automated Performance Review System",
    description: "Develop an automated system for conducting quarterly performance reviews with goal tracking, peer feedback collection, and analytics dashboard for managers.",
    goals: "Streamline review process, increase feedback frequency, provide data-driven insights.",
    estimatedStartDate: null,
    estimatedDuration: "6 months",
    requiredSkills: ["Full-stack development", "Data analytics", "Report generation"],
    proposedBy: mockColleague,
    status: "pending",
    submittedAt: at(5, 10),
    reviewedAt: null,
    reviewedBy: null,
    reviewComment: null,
    createdAt: at(5, 10),
    updatedAt: at(5, 10),
  },
  {
    id: "60000000-0000-0000-0000-000000000003",
    title: "Internal Knowledge Base Platform",
    description: "Create a searchable knowledge base platform where teams can document processes, share best practices, and collaborate on technical documentation.",
    goals: "Centralize knowledge, reduce onboarding time by 50%, improve cross-team collaboration.",
    estimatedStartDate: day(30),
    estimatedDuration: "3 months",
    requiredSkills: ["Search engine", "CMS", "Markdown support", "Version control"],
    proposedBy: mockEmployeeUser,
    status: "pending",
    submittedAt: at(2, 11),
    reviewedAt: null,
    reviewedBy: null,
    reviewComment: null,
    createdAt: at(2, 11),
    updatedAt: at(2, 11),
  },
  {
    id: "60000000-0000-0000-0000-000000000004",
    title: "Blockchain-based Payroll System",
    description: "Replace current payroll with a blockchain solution for transparency and immutability.",
    goals: "Experiment with blockchain technology in HR systems.",
    estimatedStartDate: null,
    estimatedDuration: "12 months",
    requiredSkills: ["Blockchain", "Smart contracts", "Cryptocurrency"],
    proposedBy: mockColleague,
    status: "rejected",
    submittedAt: at(15, 9),
    reviewedAt: at(14, 16),
    reviewedBy: mockAdmin,
    reviewComment: "While innovative, this doesn't align with our current technology stack and business priorities. Let's focus on proven technologies for critical systems like payroll.",
    createdAt: at(15, 9),
    updatedAt: at(14, 16),
  },
];

let proposalsStore: ProjectProposal[] = mockProposals.map((p) => ({ ...p }));

export function getMockProposals(): ProjectProposal[] {
  return proposalsStore.map((p) => ({ ...p }));
}

export function setMockProposals(next: ProjectProposal[]): void {
  proposalsStore = next.map((p) => ({ ...p }));
}

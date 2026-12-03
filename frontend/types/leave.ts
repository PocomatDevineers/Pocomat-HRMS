export type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
export type LeaveReasonCategory = "sick" | "travel" | "other";

export const DECISION_API = { APPROVE: "approved", REJECT: "rejected" } as const;
export type DecisionApiValue = (typeof DECISION_API)[keyof typeof DECISION_API];

export interface LeaveUser {
  id: string;
  email: string;
  employeeId: string;
  role: string;
  firstName: string;
  lastName: string;
  fullName: string;
}

export interface LeaveType {
  id: string;
  name: string;
  code: string;
  isPaid: boolean;
  tracksBalance: boolean;
  requiresApproval: boolean;
  monthlyAllowance?: number;
  carriesOver?: boolean;
  carryOverMaxDays?: number;
  isActive: boolean;
}

export interface LeaveDecision {
  id: string;
  decider: LeaveUser;
  decision: string; // uppercased by mapper: "APPROVED" | "REJECTED"
  comment: string;
  decidedAt: string;
}

export interface LeaveAllocation {
  month: string; // "YYYY-MM"
  days: number;
}

export interface LeaveDocument {
  id: string;
  originalName: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface LeaveRequest {
  id: string;
  requester: LeaveUser;
  leaveType: LeaveType;
  startDate: string; // yyyy-MM-dd
  endDate: string;
  isHalfDay: boolean;
  reasonCategory: LeaveReasonCategory;
  reason: string;
  proofRequired: boolean;
  hasProof: boolean;
  documentsCount?: number;
  canRevert: boolean;
  revertDeadlineAt: string | null;
  status: LeaveStatus;
  daysCount: number; // backend-calculated, authoritative
  leaveYear: number;
  allocations: LeaveAllocation[];
  decisions: LeaveDecision[];
  latestRemarks?: string; // newest non-empty decision comment
  createdAt: string;
  updatedAt: string;
}

export interface LeaveBalance {
  id: string;
  user: LeaveUser;
  leaveType: LeaveType;
  month: string; // "YYYY-MM"
  periodStart: string; // "YYYY-MM-01"
  year: number;
  monthlyAllowance: number;
  carriedInDays: number;
  allocatedDays: number;
  usedDays: number;
  pendingDays: number;
  remainingDays: number; // backend-calculated: allocated - used - pending
}

export interface Holiday {
  id: string;
  date: string;
  name: string;
}

export interface Paginated<T> {
  results: T[];
  count: number;
  page: number;
  pageSize: number;
}

export interface LeaveListParams {
  page?: number;
  pageSize?: number;
  status?: LeaveStatus;
  leaveTypeId?: string;
  userId?: string;
  departmentId?: string;
  from?: string; // date_from
  to?: string; // date_to
  month?: string; // YYYY-MM
  year?: number;
}

export interface CreateLeavePayload {
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  isHalfDay: boolean;
  reasonCategory: LeaveReasonCategory;
  reason: string;
}

export type UserRole = "EMPLOYEE" | "ADMIN";

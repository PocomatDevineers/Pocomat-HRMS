// TODO verify against LeaveRequest.status choices in the model
export type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

// TODO verify against LeaveDecisionChoice values (could be APPROVE/REJECT)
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
  isActive: boolean;
}

export interface LeaveDecision {
  id: string;
  decider: LeaveUser;
  decision: string;        // uppercased by the mapper: "APPROVED" | "REJECTED"
  comment: string;
  decidedAt: string;
}

export interface LeaveRequest {
  id: string;
  requester: LeaveUser;
  leaveType: LeaveType;
  startDate: string; // yyyy-MM-dd
  endDate: string;
  isHalfDay: boolean;
  reason: string;
  status: LeaveStatus;
  daysCount: number;       // backend-calculated, authoritative
  leaveYear: number;
  decisions: LeaveDecision[];
  latestRemarks?: string;  // newest non-empty decision comment
  createdAt: string;
  updatedAt: string;
}

export interface LeaveBalance {
  id: string;
  user: LeaveUser;
  leaveType: LeaveType;
  year: number;
  allocatedDays: number;
  usedDays: number;
  pendingDays: number;
  remainingDays: number;   // backend-calculated: allocated - used - pending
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
  from?: string;            // date_from
  to?: string;              // date_to
  year?: number;
}

export interface CreateLeavePayload {
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  isHalfDay: boolean;
  reason: string;
}

export type UserRole = "EMPLOYEE" | "ADMIN"; // TODO map from accounts.UserRole
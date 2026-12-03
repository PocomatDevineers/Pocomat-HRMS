import type {
  Holiday,
  LeaveBalance,
  LeaveDecision,
  LeaveDocument,
  LeaveReasonCategory,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  LeaveUser,
  Paginated,
} from "@/types/leave";

export interface RawUser {
  id: string;
  email: string;
  employee_id: string;
  role: string;
  first_name: string;
  last_name: string;
}

export interface RawLeaveType {
  id: string;
  name: string;
  code: string;
  is_paid: boolean;
  tracks_balance: boolean;
  requires_approval: boolean;
  monthly_allowance?: string | number;
  carries_over?: boolean;
  carry_over_max_days?: string | number;
  is_active: boolean;
}

export interface RawDecision {
  id: string;
  leave_request_id: string;
  decider: RawUser;
  decision: string;
  comment: string;
  decided_at: string;
}

export interface RawAllocation {
  month: string;
  days: string | number;
}

export interface RawLeaveDocument {
  id: string;
  original_name: string;
  content_type: string;
  size_bytes: number;
  created_at: string;
}

export interface RawLeaveRequest {
  id: string;
  requester: RawUser;
  leave_type: RawLeaveType;
  start_date: string;
  end_date: string;
  is_half_day: boolean;
  reason_category?: LeaveReasonCategory;
  reason: string;
  proof_required?: boolean;
  has_proof?: boolean;
  documents_count?: number;
  can_revert?: boolean;
  revert_deadline_at?: string | null;
  status: string;
  days_count: string | number;
  allocations?: RawAllocation[];
  decisions: RawDecision[];
  created_at: string;
  updated_at: string;
}

export interface RawBalance {
  id: string;
  user: RawUser;
  leave_type: RawLeaveType;
  month?: string;
  period_start?: string;
  monthly_allowance?: string | number;
  carried_in_days?: string | number;
  carried_in?: string | number;
  allocated_days: string | number;
  used_days: string | number;
  pending_days: string | number;
  remaining_days: string | number;
}

export interface RawHoliday {
  id: string;
  date: string;
  name: string;
}

const num = (v: string | number | undefined) => (v === undefined ? 0 : Number(v));

export const mapUser = (u: RawUser): LeaveUser => ({
  id: u.id,
  email: u.email,
  employeeId: u.employee_id,
  role: u.role,
  firstName: u.first_name,
  lastName: u.last_name,
  fullName: [u.first_name, u.last_name].filter(Boolean).join(" ") || u.email,
});

export const mapLeaveType = (t: RawLeaveType): LeaveType => ({
  id: t.id,
  name: t.name,
  code: t.code,
  isPaid: t.is_paid,
  tracksBalance: t.tracks_balance,
  requiresApproval: t.requires_approval,
  monthlyAllowance: t.monthly_allowance !== undefined ? num(t.monthly_allowance) : undefined,
  carriesOver: t.carries_over,
  carryOverMaxDays: t.carry_over_max_days !== undefined ? num(t.carry_over_max_days) : undefined,
  isActive: t.is_active,
});

const mapDecision = (d: RawDecision): LeaveDecision => ({
  id: d.id,
  decider: mapUser(d.decider),
  decision: d.decision.toUpperCase(),
  comment: d.comment,
  decidedAt: d.decided_at,
});

export const mapLeaveDocument = (d: RawLeaveDocument): LeaveDocument => ({
  id: d.id,
  originalName: d.original_name,
  contentType: d.content_type,
  sizeBytes: d.size_bytes,
  createdAt: d.created_at,
});

export const mapLeaveRequest = (r: RawLeaveRequest): LeaveRequest => {
  const decisions = (r.decisions ?? []).map(mapDecision);
  return {
    id: r.id,
    requester: mapUser(r.requester),
    leaveType: mapLeaveType(r.leave_type),
    startDate: r.start_date,
    endDate: r.end_date,
    isHalfDay: r.is_half_day,
    reasonCategory: r.reason_category ?? "other",
    reason: r.reason,
    proofRequired: Boolean(r.proof_required),
    hasProof: Boolean(r.has_proof),
    documentsCount: r.documents_count,
    canRevert: Boolean(r.can_revert),
    revertDeadlineAt: r.revert_deadline_at ?? null,
    status: r.status.toUpperCase() as LeaveStatus,
    daysCount: num(r.days_count),
    leaveYear: Number(r.start_date.slice(0, 4)),
    allocations: (r.allocations ?? []).map((a) => ({ month: a.month, days: num(a.days) })),
    decisions,
    latestRemarks: decisions.find((d) => d.comment)?.comment,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
};

export const mapBalance = (b: RawBalance): LeaveBalance => {
  const month = b.month ?? (b.period_start ? b.period_start.slice(0, 7) : "");
  const periodStart = b.period_start ?? (month ? `${month}-01` : "");
  return {
    id: b.id,
    user: mapUser(b.user),
    leaveType: mapLeaveType(b.leave_type),
    month,
    periodStart,
    year: Number((month || periodStart).slice(0, 4)) || new Date().getFullYear(),
    monthlyAllowance: num(b.monthly_allowance),
    carriedInDays: num(b.carried_in_days ?? b.carried_in),
    allocatedDays: num(b.allocated_days),
    usedDays: num(b.used_days),
    pendingDays: num(b.pending_days),
    remainingDays: num(b.remaining_days),
  };
};

export const mapHoliday = (h: RawHoliday): Holiday => ({
  id: h.id,
  date: h.date,
  name: h.name,
});

export function toPage<R, T>(
  data: R[] | { count: number; results: R[] },
  map: (r: R) => T,
  page = 1,
  pageSize = 20,
): Paginated<T> {
  if (Array.isArray(data)) {
    return { results: data.map(map), count: data.length, page, pageSize };
  }
  return { results: data.results.map(map), count: data.count, page, pageSize };
}

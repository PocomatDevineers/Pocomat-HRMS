import type {
  Holiday,
  LeaveBalance,
  LeaveDecision,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  LeaveUser,
  Paginated,
} from "@/types/leave";

/* ---------- Raw shapes (exactly what Django sends, snake_case) ---------- */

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

export interface RawLeaveRequest {
  id: string;
  requester: RawUser;
  leave_type: RawLeaveType;
  start_date: string;
  end_date: string;
  is_half_day: boolean;
  reason: string;
  status: string;
  days_count: string | number; // decimal, arrives as a string
  leave_year: number;
  decisions: RawDecision[];
  created_at: string;
  updated_at: string;
}

export interface RawBalance {
  id: string;
  user: RawUser;
  leave_type: RawLeaveType;
  year: number;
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

/* ---------- Helpers ---------- */

const num = (v: string | number) => Number(v);

/* ---------- Mappers (raw to frontend types) ---------- */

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
  isActive: t.is_active,
});

const mapDecision = (d: RawDecision): LeaveDecision => ({
  id: d.id,
  decider: mapUser(d.decider),
  decision: d.decision.toUpperCase(), // "approved" -> "APPROVED"
  comment: d.comment,
  decidedAt: d.decided_at,
});

export const mapLeaveRequest = (r: RawLeaveRequest): LeaveRequest => {
  const decisions = (r.decisions ?? []).map(mapDecision); // backend orders newest first
  return {
    id: r.id,
    requester: mapUser(r.requester),
    leaveType: mapLeaveType(r.leave_type),
    startDate: r.start_date,
    endDate: r.end_date,
    isHalfDay: r.is_half_day,
    reason: r.reason,
    status: r.status.toUpperCase() as LeaveStatus, // "pending" -> "PENDING"
    daysCount: num(r.days_count),
    leaveYear: r.leave_year,
    decisions,
    latestRemarks: decisions.find((d) => d.comment)?.comment,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
};

export const mapBalance = (b: RawBalance): LeaveBalance => ({
  id: b.id,
  user: mapUser(b.user),
  leaveType: mapLeaveType(b.leave_type),
  year: b.year,
  allocatedDays: num(b.allocated_days),
  usedDays: num(b.used_days),
  pendingDays: num(b.pending_days),
  remainingDays: num(b.remaining_days),
});

export const mapHoliday = (h: RawHoliday): Holiday => ({
  id: h.id,
  date: h.date,
  name: h.name,
});

/* ---------- Pagination ---------- */

// Accepts a plain array or a DRF page ({ count, results }).
// TODO: confirm which one your views return (check DEFAULT_PAGINATION_CLASS in settings.py).
export function toPage<R, T>(
  data: R[] | { count: number; results: R[] },
  map: (r: R) => T,
  page = 1,
  pageSize = 10,
): Paginated<T> {
  if (Array.isArray(data)) {
    return { results: data.map(map), count: data.length, page, pageSize };
  }
  return { results: data.results.map(map), count: data.count, page, pageSize };
}
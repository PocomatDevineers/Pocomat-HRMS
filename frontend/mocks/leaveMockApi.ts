/**
 * Mock Leave API with the same methods as leaveService.
 * Leave requests are saved in localStorage; holidays reset on reload.
 */

import type {
  CreateLeavePayload,
  Holiday,
  LeaveBalance,
  LeaveListParams,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  LeaveUser,
  Paginated,
} from "@/types/leave";

const YEAR = new Date().getFullYear();
const STORAGE_KEY = "mock-leave-requests";

// "user-1" matches the stub in getCurrentUser()
const ME: LeaveUser = {
  id: "user-1",
  email: "admin@pocomat.com",
  employeeId: "EMP001",
  role: "admin",
  firstName: "Admin",
  lastName: "User",
  fullName: "Admin User",
};

const COLLEAGUE: LeaveUser = {
  id: "user-2",
  email: "john@example.com",
  employeeId: "EMP002",
  role: "employee",
  firstName: "John",
  lastName: "Doe",
  fullName: "John Doe",
};

const leaveType = (id: string, name: string, code: string, isPaid: boolean): LeaveType => ({
  id,
  name,
  code,
  isPaid,
  tracksBalance: true,
  requiresApproval: true,
  isActive: true,
});

export const mockLeaveTypes: LeaveType[] = [
  leaveType("1", "Annual Leave", "ANNUAL", true),
  leaveType("2", "Sick Leave", "SICK", true),
  leaveType("3", "Personal Leave", "PERSONAL", false),
];

const makeRequest = (
  id: string,
  requester: LeaveUser,
  type: LeaveType,
  startDate: string,
  endDate: string,
  daysCount: number,
  status: LeaveStatus,
  reason: string,
): LeaveRequest => ({
  id,
  requester,
  leaveType: type,
  startDate,
  endDate,
  isHalfDay: daysCount === 0.5,
  reasonCategory: "other",
  reason,
  proofRequired: false,
  hasProof: false,
  canRevert: false,
  revertDeadlineAt: null,
  status,
  daysCount,
  leaveYear: Number(startDate.slice(0, 4)),
  allocations: [{ month: startDate.slice(0, 7), days: daysCount }],
  decisions: [],
  createdAt: `${YEAR}-01-05T10:00:00Z`,
  updatedAt: `${YEAR}-01-05T10:00:00Z`,
});

export let mockLeaveRequests: LeaveRequest[] = [
  makeRequest("req-1", ME, mockLeaveTypes[0], `${YEAR}-03-10`, `${YEAR}-03-12`, 3, "APPROVED", "Family trip"),
  makeRequest("req-2", ME, mockLeaveTypes[1], `${YEAR}-12-15`, `${YEAR}-12-15`, 0.5, "PENDING", "Doctor appointment"),
  makeRequest("req-3", COLLEAGUE, mockLeaveTypes[0], `${YEAR}-12-21`, `${YEAR}-12-23`, 3, "PENDING", "Personal matters"),
];

const makeBalance = (
  id: string,
  type: LeaveType,
  allocated: number,
  used: number,
  pending: number,
): LeaveBalance => ({
  id,
  user: ME,
  leaveType: type,
  month: `${YEAR}-${String(new Date().getMonth() + 1).padStart(2, "0")}`,
  periodStart: `${YEAR}-${String(new Date().getMonth() + 1).padStart(2, "0")}-01`,
  year: YEAR,
  monthlyAllowance: allocated,
  carriedInDays: 0,
  allocatedDays: allocated,
  usedDays: used,
  pendingDays: pending,
  remainingDays: allocated - used - pending,
});

export const mockBalances: LeaveBalance[] = [
  makeBalance("bal-1", mockLeaveTypes[0], 20, 3, 0),
  makeBalance("bal-2", mockLeaveTypes[1], 10, 0, 0.5),
  makeBalance("bal-3", mockLeaveTypes[2], 5, 0, 0),
];

export let mockHolidays: Holiday[] = [
  { id: "hol-1", date: `${YEAR}-12-25`, name: "Christmas Day" },
  { id: "hol-2", date: `${YEAR + 1}-01-01`, name: "New Year's Day" },
];

// Reads saved requests, if there are any
function load() {
  if (typeof window === "undefined") return;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) mockLeaveRequests = JSON.parse(saved);
  } catch {
    // Ignore unreadable storage and keep the current data
  }
}

function save() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mockLeaveRequests));
  } catch {
    // Storage unavailable: data stays in memory only
  }
}

// Simulates network delay, then picks up the latest saved data
const delay = async (ms = 300) => {
  await new Promise<void>((resolve) => setTimeout(resolve, ms));
  load();
};

function paginate(rows: LeaveRequest[], p: LeaveListParams = {}): Paginated<LeaveRequest> {
  const { page = 1, pageSize = 10, status, leaveTypeId, userId, year, from, to } = p;

  const filtered = rows.filter(
    (r) =>
      (!status || r.status === status) &&
      (!leaveTypeId || r.leaveType.id === leaveTypeId) &&
      (!userId || r.requester.id === userId) &&
      (!year || r.leaveYear === year) &&
      (!from || r.endDate >= from) &&
      (!to || r.startDate <= to),
  );

  const start = (page - 1) * pageSize;
  return { results: filtered.slice(start, start + pageSize), count: filtered.length, page, pageSize };
}

function findRequest(id: string): LeaveRequest {
  const request = mockLeaveRequests.find((r) => r.id === id);
  if (!request) throw new Error("Request not found");
  return request;
}

// Replaces the object (rather than mutating it) so React sees the change
function update(id: string, changes: Partial<LeaveRequest>): LeaveRequest {
  const next = { ...findRequest(id), ...changes, updatedAt: new Date().toISOString() };
  mockLeaveRequests = mockLeaveRequests.map((r) => (r.id === id ? next : r));
  save();
  return next;
}

function decide(id: string, status: "APPROVED" | "REJECTED", comment: string) {
  const decidedAt = new Date().toISOString();
  const revertDeadlineAt =
    status === "APPROVED" ? new Date(Date.now() + 24 * 3600 * 1000).toISOString() : null;
  return update(id, {
    status,
    canRevert: status === "APPROVED",
    revertDeadlineAt,
    latestRemarks: comment || undefined,
    decisions: [
      { id: `dec-${Date.now()}`, decider: ME, decision: status, comment, decidedAt },
      ...findRequest(id).decisions,
    ],
  });
}

// Counts calendar days; the real backend calculates working days
function countDays(p: CreateLeavePayload) {
  if (p.isHalfDay) return 0.5;
  return (Date.parse(p.endDate) - Date.parse(p.startDate)) / 86_400_000 + 1;
}

export const mockLeaveApi = {
  async getLeaveTypes() {
    await delay();
    return mockLeaveTypes;
  },
  async getMyBalances(year?: number) {
    await delay();
    return mockBalances.filter((b) => !year || b.year === year);
  },
  async getMyRequests(p?: LeaveListParams) {
    await delay();
    return paginate(mockLeaveRequests.filter((r) => r.requester.id === ME.id), p);
  },
  async getTeamRequests(p?: LeaveListParams) {
    await delay();
    return paginate(mockLeaveRequests, p);
  },
  async getRequest(id: string) {
    await delay();
    return findRequest(id);
  },
  async createRequest(p: CreateLeavePayload) {
    await delay();
    const type = mockLeaveTypes.find((t) => t.id === p.leaveTypeId);
    if (!type) throw new Error("Leave type not found");
    const request: LeaveRequest = {
      ...makeRequest(`req-${Date.now()}`, ME, type, p.startDate, p.endDate, countDays(p), "PENDING", p.reason),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    mockLeaveRequests = [request, ...mockLeaveRequests];
    save();
    return request;
  },
  async cancelRequest(id: string) {
    await delay();
    return update(id, { status: "CANCELLED", canRevert: false, revertDeadlineAt: null });
  },
  async approve(id: string, comment = "") {
    await delay();
    return decide(id, "APPROVED", comment);
  },
  async reject(id: string, comment: string) {
    await delay();
    return decide(id, "REJECTED", comment);
  },
  async getHolidays() {
    await delay();
    return mockHolidays;
  },
  async createHoliday(input: { date: string; name: string }) {
    await delay();
    const holiday: Holiday = { id: `hol-${Date.now()}`, ...input };
    mockHolidays = [...mockHolidays, holiday];
    return holiday;
  },
  async deleteHoliday(id: string) {
    await delay();
    mockHolidays = mockHolidays.filter((h) => h.id !== id);
  },
};
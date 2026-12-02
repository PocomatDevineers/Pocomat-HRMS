import { api } from "@/lib/api";
import {
  mapBalance, mapHoliday, mapLeaveRequest, mapLeaveType, toPage,
  type RawBalance, type RawDecision, type RawHoliday, type RawLeaveRequest, type RawLeaveType,
} from "@/services/leaveMappers";
import { DECISION_API } from "@/types/leave";
import type { CreateLeavePayload, DecisionApiValue, LeaveListParams } from "@/types/leave";
import { mockLeaveApi } from "@/mocks/leaveMockApi";

// Check if mock API should be used
const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK_API === "true";

type Page<R> = R[] | { count: number; results: R[] };

// Filter names confirmed from the team endpoint docs. TODO: confirm `page_size` in the pagination class.
const toQuery = (p: LeaveListParams = {}) => ({
  page: p.page,
  page_size: p.pageSize,
  status: p.status?.toLowerCase(),   // backend statuses are lowercase
  leave_type: p.leaveTypeId,
  user: p.userId,
  department: p.departmentId,
  date_from: p.from,
  date_to: p.to,
  year: p.year,
});

async function getRequest(id: string) {
  return mapLeaveRequest(await api<RawLeaveRequest>(`/leave-requests/${id}`));
}

async function decide(id: string, decision: DecisionApiValue, comment: string) {
  // The endpoint returns the created decision, not the request, so refetch for the new status.
  await api<RawDecision>(`/leave-requests/${id}/decide`, { method: "POST", body: { decision, comment } });
  return getRequest(id);
}

export const leaveService = {
  // Leave types (any authenticated user can list)
  async getLeaveTypes() {
    if (USE_MOCK) return mockLeaveApi.getLeaveTypes();
    const data = await api<Page<RawLeaveType>>("/leave-types");
    return toPage(data, mapLeaveType).results.filter((t) => t.isActive);
  },

  // Balances of the current user (defaults to the current leave year)
  async getMyBalances(year?: number) {
    if (USE_MOCK) return mockLeaveApi.getMyBalances(year);
    const data = await api<Page<RawBalance>>("/me/leave-balances", { params: { year } });
    return toPage(data, mapBalance).results;
  },

  // The caller's OWN requests only, even for admins
  async getMyRequests(p?: LeaveListParams) {
    if (USE_MOCK) return mockLeaveApi.getMyRequests(p);
    const data = await api<Page<RawLeaveRequest>>("/leave-requests", { params: toQuery(p) });
    return toPage(data, mapLeaveRequest, p?.page, p?.pageSize);
  },
  
  async getRequest(id: string) {
    if (USE_MOCK) return mockLeaveApi.getRequest(id);
    return getRequest(id);
  },

  async createRequest(p: CreateLeavePayload) {
    if (USE_MOCK) return mockLeaveApi.createRequest(p);
    const raw = await api<RawLeaveRequest>("/leave-requests", {
      method: "POST",
      body: {
        leave_type_id: p.leaveTypeId,
        start_date: p.startDate,
        end_date: p.endDate,
        is_half_day: p.isHalfDay,
        reason: p.reason,
      },
    });
    return mapLeaveRequest(raw);
  },

  async cancelRequest(id: string, reason = "") {
    if (USE_MOCK) return mockLeaveApi.cancelRequest(id);
    const raw = await api<RawLeaveRequest>(`/leave-requests/${id}/cancel`, {
      method: "POST",
      body: { reason },
    });
    return mapLeaveRequest(raw);
  },

  // Admin: all requests. Department manager: members of managed departments. Others get 403.
  async getTeamRequests(p?: LeaveListParams) {
    if (USE_MOCK) return mockLeaveApi.getTeamRequests(p);
    const data = await api<Page<RawLeaveRequest>>("/leave-requests/team", { params: toQuery(p) });
    return toPage(data, mapLeaveRequest, p?.page, p?.pageSize);
  },
  
  async approve(id: string, comment = "") {
    if (USE_MOCK) return mockLeaveApi.approve(id, comment);
    return decide(id, DECISION_API.APPROVE, comment);
  },
  
  async reject(id: string, comment: string) {
    if (USE_MOCK) return mockLeaveApi.reject(id, comment);
    return decide(id, DECISION_API.REJECT, comment);
  },

  // Holidays: everyone can list, admins create/delete, no update endpoint
  async getHolidays() {
    if (USE_MOCK) return mockLeaveApi.getHolidays();
    const data = await api<Page<RawHoliday>>("/holidays");
    return toPage(data, mapHoliday).results;
  },
  
  async createHoliday(input: { date: string; name: string }) {
    if (USE_MOCK) return mockLeaveApi.createHoliday(input);
    return mapHoliday(await api<RawHoliday>("/holidays", { method: "POST", body: input }));
  },
  
  async deleteHoliday(id: string) {
    if (USE_MOCK) return mockLeaveApi.deleteHoliday(id);
    await api<void>(`/holidays/${id}`, { method: "DELETE" });
  },
};
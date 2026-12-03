import { api, apiBlob } from "@/lib/api";
import { isMockMode } from "@/lib/auth";
import { mockLeaveApi } from "@/mocks/leaveMockApi";
import {
  mapBalance,
  mapHoliday,
  mapLeaveDocument,
  mapLeaveRequest,
  mapLeaveType,
  toPage,
  type RawBalance,
  type RawDecision,
  type RawHoliday,
  type RawLeaveDocument,
  type RawLeaveRequest,
  type RawLeaveType,
} from "@/services/leaveMappers";
import { DECISION_API } from "@/types/leave";
import type {
  CreateLeavePayload,
  DecisionApiValue,
  LeaveDocument,
  LeaveListParams,
} from "@/types/leave";

type Page<R> = R[] | { count: number; results: R[] };

const toQuery = (p: LeaveListParams = {}) => ({
  page: p.page,
  page_size: p.pageSize,
  status: p.status?.toLowerCase(),
  leave_type: p.leaveTypeId,
  user: p.userId,
  department: p.departmentId,
  date_from: p.from,
  date_to: p.to,
  month: p.month,
  year: p.year,
});

async function getRequest(id: string) {
  return mapLeaveRequest(await api<RawLeaveRequest>(`/leave-requests/${id}`));
}

async function decide(id: string, decision: DecisionApiValue, comment: string) {
  await api<RawDecision>(`/leave-requests/${id}/decide`, {
    method: "POST",
    body: { decision, comment },
  });
  return getRequest(id);
}

export const leaveService = {
  async getLeaveTypes() {
    if (isMockMode()) return mockLeaveApi.getLeaveTypes();
    const data = await api<Page<RawLeaveType>>("/leave-types", { params: { page_size: 100 } });
    return toPage(data, mapLeaveType).results.filter((t) => t.isActive);
  },

  async createLeaveType(payload: {
    name: string;
    code: string;
    is_paid?: boolean;
    tracks_balance?: boolean;
    requires_approval?: boolean;
    monthly_allowance?: string | number;
    carries_over?: boolean;
    carry_over_max_days?: string | number;
  }) {
    const raw = await api<RawLeaveType>("/leave-types", { method: "POST", body: payload });
    return mapLeaveType(raw);
  },

  async updateLeaveType(
    id: string,
    payload: Partial<{
      name: string;
      code: string;
      is_paid: boolean;
      tracks_balance: boolean;
      requires_approval: boolean;
      monthly_allowance: string | number;
      carries_over: boolean;
      carry_over_max_days: string | number;
      is_active: boolean;
    }>,
  ) {
    const raw = await api<RawLeaveType>(`/leave-types/${id}`, { method: "PATCH", body: payload });
    return mapLeaveType(raw);
  },

  // Monthly balances for the current user (defaults to current business month on backend)
  async getMyBalances(month?: string) {
    if (isMockMode()) return mockLeaveApi.getMyBalances();
    const data = await api<Page<RawBalance>>("/me/leave-balances", {
      params: month ? { month, page_size: 100 } : { page_size: 100 },
    });
    return toPage(data, mapBalance).results;
  },

  async getLeaveBalances(params?: { month?: string; user_id?: string; leave_type_id?: string }) {
    const data = await api<Page<RawBalance>>("/leave-balances", {
      params: { ...params, page_size: 100 },
    });
    return toPage(data, mapBalance);
  },

  async adjustLeaveBalance(
    id: string,
    payload: {
      allocated_days?: string | number;
      carried_in_days?: string | number;
      used_days?: string | number;
      reason: string;
    },
  ) {
    return mapBalance(
      await api<RawBalance>(`/leave-balances/${id}`, { method: "PATCH", body: payload }),
    );
  },

  async bulkAllocateBalances(payload: {
    month: string;
    role?: string;
    department_id?: string;
    leave_type_id?: string;
  }) {
    return api<{
      month: string;
      period_start: string;
      leave_type_id: string | null;
      created_count: number;
      skipped_count: number;
    }>("/leave-balances/allocate", {
      method: "POST",
      body: payload,
    });
  },

  async getMyRequests(p?: LeaveListParams) {
    if (isMockMode()) return mockLeaveApi.getMyRequests(p);
    const data = await api<Page<RawLeaveRequest>>("/leave-requests", { params: toQuery(p) });
    return toPage(data, mapLeaveRequest, p?.page, p?.pageSize);
  },

  async getRequest(id: string) {
    if (isMockMode()) return mockLeaveApi.getRequest(id);
    return getRequest(id);
  },

  async createRequest(p: CreateLeavePayload) {
    if (isMockMode()) return mockLeaveApi.createRequest(p);
    const raw = await api<RawLeaveRequest>("/leave-requests", {
      method: "POST",
      body: {
        leave_type_id: p.leaveTypeId,
        start_date: p.startDate,
        end_date: p.endDate,
        is_half_day: p.isHalfDay,
        reason_category: p.reasonCategory,
        reason: p.reason,
      },
    });
    return mapLeaveRequest(raw);
  },

  async cancelRequest(id: string, reason = "") {
    if (isMockMode()) return mockLeaveApi.cancelRequest(id);
    const raw = await api<RawLeaveRequest>(`/leave-requests/${id}/cancel`, {
      method: "POST",
      body: { reason },
    });
    return mapLeaveRequest(raw);
  },

  async getTeamRequests(p?: LeaveListParams) {
    if (isMockMode()) return mockLeaveApi.getTeamRequests(p);
    const data = await api<Page<RawLeaveRequest>>("/leave-requests/team", { params: toQuery(p) });
    return toPage(data, mapLeaveRequest, p?.page, p?.pageSize);
  },

  async approve(id: string, comment = "") {
    if (isMockMode()) return mockLeaveApi.approve(id, comment);
    return decide(id, DECISION_API.APPROVE, comment);
  },

  async reject(id: string, comment: string) {
    if (isMockMode()) return mockLeaveApi.reject(id, comment);
    return decide(id, DECISION_API.REJECT, comment);
  },

  // Proof Documents
  async getDocuments(requestId: string): Promise<LeaveDocument[]> {
    if (isMockMode()) return [];
    const rows = await api<RawLeaveDocument[]>(`/leave-requests/${requestId}/documents`);
    return rows.map(mapLeaveDocument);
  },

  async uploadDocument(requestId: string, file: File): Promise<LeaveDocument> {
    const formData = new FormData();
    formData.append("file", file);
    const raw = await api<RawLeaveDocument>(`/leave-requests/${requestId}/documents`, {
      method: "POST",
      body: formData,
    });
    return mapLeaveDocument(raw);
  },

  async deleteDocument(requestId: string, documentId: string): Promise<void> {
    await api<void>(`/leave-requests/${requestId}/documents/${documentId}`, {
      method: "DELETE",
    });
  },

  async downloadDocument(requestId: string, documentId: string, filename: string): Promise<void> {
    const blob = await apiBlob(
      `/leave-requests/${requestId}/documents/${documentId}/download`,
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename || "proof-document";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },

  // Holidays
  async getHolidays(year?: number) {
    if (isMockMode()) return mockLeaveApi.getHolidays();
    const data = await api<Page<RawHoliday>>("/holidays", {
      params: { page_size: 100, year },
    });
    return toPage(data, mapHoliday).results;
  },

  async createHoliday(input: { date: string; name: string }) {
    if (isMockMode()) return mockLeaveApi.createHoliday(input);
    return mapHoliday(await api<RawHoliday>("/holidays", { method: "POST", body: input }));
  },

  async deleteHoliday(id: string) {
    if (isMockMode()) return mockLeaveApi.deleteHoliday(id);
    await api<void>(`/holidays/${id}`, { method: "DELETE" });
  },
};

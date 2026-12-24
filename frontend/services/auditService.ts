import { api } from "@/lib/api";
import { isMockMode } from "@/lib/auth";
import { mockAuditApi } from "@/mocks/auditMockApi";
import type { AuditLogFilterParams, PaginatedAuditLogs } from "@/types/audit";

export const auditService = {
  async getAuditLogs(params: AuditLogFilterParams = {}): Promise<PaginatedAuditLogs> {
    if (isMockMode()) {
      return mockAuditApi.getAuditLogs(params);
    }
    return api<PaginatedAuditLogs>("/audit-logs", {
      params: {
        actor: params.actor,
        action: params.action,
        target_type: params.target_type,
        date_from: params.date_from,
        date_to: params.date_to,
        search: params.search,
        ordering: params.ordering,
        page: params.page,
        page_size: params.page_size ?? 20,
      },
    });
  },
};

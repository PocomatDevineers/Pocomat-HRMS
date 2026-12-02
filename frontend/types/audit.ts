// Audit log types
// MOCK ONLY - No backend audit log endpoint exists

// ── Audit Log ─────────────────────────────────────────────────────────────────

export interface AuditLog {
  id: string;
  actor: {
    id: string;
    email: string;
    employee_id: string;
    first_name: string;
    last_name: string;
  } | null; // null for system actions
  action: string; // e.g., "account.created", "account.role_changed", "leave.approved"
  target_type: string; // e.g., "User", "LeaveRequest", "Project"
  target_id: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  reason: string;
  ip_address: string | null;
  created_at: string;
}

export interface PaginatedAuditLogs {
  count: number;
  next: string | null;
  previous: string | null;
  results: AuditLog[];
}

// ── Filter Params ─────────────────────────────────────────────────────────────

export interface AuditLogFilterParams {
  actor?: string; // UUID
  action?: string;
  target_type?: string;
  date_from?: string; // YYYY-MM-DD
  date_to?: string; // YYYY-MM-DD
  search?: string; // searches reason, action
  ordering?: string; // created_at | action (prefix - for desc)
  page?: number;
  page_size?: number;
}

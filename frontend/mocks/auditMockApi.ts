// Mock audit log API
// MOCK ONLY - No backend audit endpoint exists

import type { AuditLog, PaginatedAuditLogs, AuditLogFilterParams } from "@/types/audit";

// Sample audit logs
export const mockAuditLogs: AuditLog[] = [
  {
    id: "audit-001",
    actor: {
      id: "user-admin-001",
      email: "admin@pocomat.com",
      employee_id: "EMP001",
      first_name: "Admin",
      last_name: "User",
    },
    action: "account.created",
    target_type: "User",
    target_id: "user-003",
    before: null,
    after: { email: "new.employee@pocomat.com", role: "employee" },
    reason: "New employee onboarding",
    ip_address: "192.168.1.100",
    created_at: "2026-11-25T10:30:00Z",
  },
  {
    id: "audit-002",
    actor: {
      id: "user-admin-001",
      email: "admin@pocomat.com",
      employee_id: "EMP001",
      first_name: "Admin",
      last_name: "User",
    },
    action: "account.role_changed",
    target_type: "User",
    target_id: "user-005",
    before: { role: "intern" },
    after: { role: "employee" },
    reason: "Converted from intern to full-time employee",
    ip_address: "192.168.1.100",
    created_at: "2026-11-24T14:15:00Z",
  },
  {
    id: "audit-003",
    actor: {
      id: "user-manager-001",
      email: "manager@pocomat.com",
      employee_id: "EMP002",
      first_name: "Manager",
      last_name: "Lead",
    },
    action: "leave.approved",
    target_type: "LeaveRequest",
    target_id: "leave-010",
    before: { status: "pending" },
    after: { status: "approved" },
    reason: "Approved sick leave",
    ip_address: "192.168.1.105",
    created_at: "2026-11-24T09:20:00Z",
  },
  {
    id: "audit-004",
    actor: {
      id: "user-admin-001",
      email: "admin@pocomat.com",
      employee_id: "EMP001",
      first_name: "Admin",
      last_name: "User",
    },
    action: "account.deactivated",
    target_type: "User",
    target_id: "user-012",
    before: { is_active: true },
    after: { is_active: false },
    reason: "Employment ended",
    ip_address: "192.168.1.100",
    created_at: "2026-11-23T16:45:00Z",
  },
  {
    id: "audit-005",
    actor: {
      id: "user-admin-001",
      email: "admin@pocomat.com",
      employee_id: "EMP001",
      first_name: "Admin",
      last_name: "User",
    },
    action: "department.created",
    target_type: "Department",
    target_id: "dept-005",
    before: null,
    after: { name: "Research & Development", code: "R&D" },
    reason: "New department setup",
    ip_address: "192.168.1.100",
    created_at: "2026-11-22T11:00:00Z",
  },
  {
    id: "audit-006",
    actor: null, // System action
    action: "system.backup_completed",
    target_type: "System",
    target_id: "backup-daily",
    before: null,
    after: { status: "success", size_mb: 1024 },
    reason: "Automated daily backup",
    ip_address: null,
    created_at: "2026-11-22T02:00:00Z",
  },
  {
    id: "audit-007",
    actor: {
      id: "user-admin-001",
      email: "admin@pocomat.com",
      employee_id: "EMP001",
      first_name: "Admin",
      last_name: "User",
    },
    action: "account.password_reset_by_admin",
    target_type: "User",
    target_id: "user-008",
    before: null,
    after: { must_change_password: true },
    reason: "User locked out of email",
    ip_address: "192.168.1.100",
    created_at: "2026-11-21T13:30:00Z",
  },
  {
    id: "audit-008",
    actor: {
      id: "user-manager-001",
      email: "manager@pocomat.com",
      employee_id: "EMP002",
      first_name: "Manager",
      last_name: "Lead",
    },
    action: "project.member_added",
    target_type: "ProjectMember",
    target_id: "member-050",
    before: null,
    after: { user_id: "user-010", role: "member" },
    reason: "Added to development team",
    ip_address: "192.168.1.105",
    created_at: "2026-11-20T10:15:00Z",
  },
];

// Simulate async delay
const delay = () => new Promise((resolve) => setTimeout(resolve, 300));

export const mockAuditApi = {
  async getAuditLogs(filters?: AuditLogFilterParams): Promise<PaginatedAuditLogs> {
    await delay();

    let filtered = [...mockAuditLogs];

    // Apply filters
    if (filters?.actor) {
      filtered = filtered.filter((log) => log.actor?.id === filters.actor);
    }

    if (filters?.action) {
      filtered = filtered.filter((log) => log.action.includes(filters.action!));
    }

    if (filters?.target_type) {
      filtered = filtered.filter((log) => log.target_type === filters.target_type);
    }

    if (filters?.date_from) {
      filtered = filtered.filter(
        (log) => new Date(log.created_at) >= new Date(filters.date_from!)
      );
    }

    if (filters?.date_to) {
      filtered = filtered.filter(
        (log) => new Date(log.created_at) <= new Date(filters.date_to!)
      );
    }

    if (filters?.search) {
      const search = filters.search.toLowerCase();
      filtered = filtered.filter(
        (log) =>
          log.action.toLowerCase().includes(search) ||
          log.reason.toLowerCase().includes(search)
      );
    }

    // Sort by created_at desc by default
    filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    // Pagination
    const page = filters?.page || 1;
    const pageSize = filters?.page_size || 20;
    const start = (page - 1) * pageSize;
    const end = start + pageSize;
    const results = filtered.slice(start, end);

    return {
      count: filtered.length,
      next: end < filtered.length ? `?page=${page + 1}` : null,
      previous: page > 1 ? `?page=${page - 1}` : null,
      results,
    };
  },
};

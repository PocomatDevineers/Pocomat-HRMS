import EmployeeDashboardClient from "./EmployeeDashboardClient";
import { mockUserProfile } from "@/mocks/profileMockApi";
import { mockReports } from "@/mocks/reportMockApi";

// Mock leave balance — mirrors GET /api/me/leave-balances (LeaveBalanceSerializer)
// TODO: replace with real API call when auth is wired
const mockLeaveBalances = [
  {
    id: "lb001",
    leave_type: { id: "lt1", name: "Annual Leave", code: "AL", is_paid: true, tracks_balance: true, requires_approval: true, is_active: true, created_at: "", updated_at: "" },
    year: 2026,
    allocated_days: "15.0",
    used_days: "3.0",
    pending_days: "1.0",
    remaining_days: "11.0",
  },
];

// Mock leave requests — mirrors GET /api/leave-requests (pending count)
const mockPendingLeaveCount = 1;

export default function EmployeeDashboardPage() {
  return (
    <EmployeeDashboardClient
      user={mockUserProfile}
      leaveBalances={mockLeaveBalances}
      pendingLeaveCount={mockPendingLeaveCount}
      recentReports={mockReports.slice(0, 3)}
    />
  );
}

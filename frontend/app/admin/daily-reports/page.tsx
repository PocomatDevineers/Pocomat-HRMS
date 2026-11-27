import { DailyReportsClient } from "@/components/daily-report/DailyReportsClient";
import { mockAdmin } from "@/mocks/dailyReportMockApi";

export default function AdminDailyReportsPage() {
  return <DailyReportsClient variant="admin" currentUser={mockAdmin} />;
}

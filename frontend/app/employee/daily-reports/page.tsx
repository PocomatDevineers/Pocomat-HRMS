import DailyReportsClient from "./DailyReportsClient"
import { mockReports } from "@/mocks/reportMockApi"

export default function DailyReportsPage() {
  // TODO: replace mockReports with getMyReports(token) when auth is wired
  return <DailyReportsClient reports={mockReports} />
}

"use client";

import { PageHeader } from "@/components/shared/pageHeader";
import { LeaveCalendar } from "@/components/leave/LeaveCalender";

export default function EmployeeCalendarPage() {
  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <PageHeader
        title="Leave Calendar"
        description="View your approved and pending leave on the calendar"
      />

      <LeaveCalendar variant="employee" />
    </div>
  );
}

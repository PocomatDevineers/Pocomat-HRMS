import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { DailyReportsClient } from "@/components/daily-report/DailyReportsClient";

function MyReportsContent() {
  const user = getCurrentUser();
  
  return <DailyReportsClient variant="employee" currentUser={user} />;
}

export default function MyReportsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-muted-foreground">Loading reports...</div>}>
      <MyReportsContent />
    </Suspense>
  );
}

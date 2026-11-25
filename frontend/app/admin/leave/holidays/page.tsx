"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/pageHeader";
import { HolidayManager } from "@/components/leave/holidays/HolidayManager";
import { getCurrentUser } from "@/lib/auth";
import { isHrAdmin } from "@/lib/access";

export default function HolidaysPage() {
  const router = useRouter();

  // Guard: Only HR admins can access this page
  useEffect(() => {
    const user = getCurrentUser();
    if (!isHrAdmin(user)) {
      router.replace("/admin/leave");
    }
  }, [router]);

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <PageHeader
        title="Holiday Management"
        description="Manage company holidays and observances"
      />

      <HolidayManager />
    </div>
  );
}

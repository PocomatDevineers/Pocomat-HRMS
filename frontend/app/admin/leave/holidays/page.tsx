"use client";

import { useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/shared/pageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { HolidayManager } from "@/components/leave/holidays/HolidayManager";
import { useAsync } from "@/hooks/useAsync";
import { getCurrentUser } from "@/lib/auth";
import { isHrAdmin } from "@/lib/access";
import { leaveService } from "@/services/leaveService";

export default function HolidaysPage() {
  const router = useRouter();
  const canManage = isHrAdmin(getCurrentUser());

  // Guard: Only HR admins can access this page
  useEffect(() => {
    if (!canManage) router.replace("/admin/leave");
  }, [canManage, router]);

  const fetchHolidays = useCallback(() => leaveService.getHolidays(), []);
  const { data, loading, error, reload } = useAsync(fetchHolidays);

  const handleAdd = async (input: { date: string; name: string }) => {
    await leaveService.createHoliday(input);
    reload();
  };

  const handleDelete = async (id: string) => {
    await leaveService.deleteHoliday(id);
    reload();
  };

  const renderHolidays = () => {
    if (loading) {
      return <div className="h-64 animate-pulse rounded-lg bg-muted" />;
    }

    if (error) {
      return <ErrorState error={error} onRetry={reload} />;
    }

    return (
      <HolidayManager
        holidays={data ?? []}
        onAdd={handleAdd}
        onDelete={handleDelete}
        canManage={canManage}
      />
    );
  };

  return (
    <div className="space-y-6 p-4 md:p-6 lg:p-8">
      <PageHeader
        title="Holiday Management"
        description="Manage company holidays and observances"
      />

      {renderHolidays()}
    </div>
  );
}
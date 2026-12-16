"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isMockMode } from "@/lib/auth";
import { getSessionUser } from "@/lib/auth";

export default function DailyReportsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    const user = getSessionUser();
    if (!user && !isMockMode()) {
      router.replace("/login");
      return;
    }
    router.replace(
      user?.role === "admin" || user?.isApprover ? "/admin/team-reports" : "/employee/daily-reports",
    );
  }, [router]);

  return <div className="p-6 text-sm text-muted-foreground">Redirecting...</div>;
}

"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { isHrAdmin } from "@/lib/access";

// The shell comes from app/admin/layout.tsx. This layout only checks access.
export default function AdminNoticesLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const user = useCurrentUser();
  const allowed = user ? isHrAdmin(user) : false;

  useEffect(() => {
    if (user && !allowed) router.replace("/employee/dashboard");
  }, [user, allowed, router]);

  if (!allowed) return <div className="p-4">Loading...</div>;

  return <>{children}</>;
}
"use client";

import { Suspense, useEffect } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { canManageProjects } from "@/lib/access";
import { buildNav } from "@/lib/navigation";

const loading = <div className="p-4">Loading...</div>;

export default function AdminProjectsLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const user = useCurrentUser();
  const allowed = user ? canManageProjects(user) : false;

  useEffect(() => {
    if (user && !allowed) router.replace("/employee/projects");
  }, [user, allowed, router]);

  if (!user || !allowed) return loading;

  return (
    <Suspense fallback={loading}>
      <AppShell items={buildNav(user)} user={user}>
        {children}
      </AppShell>
    </Suspense>
  );
}
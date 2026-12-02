"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { isMockMode, syncAuthFromUserProfile } from "@/lib/auth";
import { buildNav } from "@/lib/navigation";
import { authService } from "@/services/authService";
import type { SessionUser } from "@/types/auth";

const PLACEHOLDER_USER: SessionUser = {
  id: "",
  email: "",
  employeeId: "",
  role: "employee",
  mustChangePassword: false,
  firstName: "",
  lastName: "",
  fullName: "",
  isApprover: false,
};

const APPROVER_ADMIN_PREFIXES = [
  "/admin/leave",
  "/admin/team-reports",
  "/admin/attendance",
  "/admin/projects",
  "/admin/proposals",
];

function canAccessAdminPath(pathname: string, user: SessionUser): boolean {
  if (user.role === "admin") return true;
  if (!user.isApprover) return false;
  if (pathname.startsWith("/admin/leave/holidays")) return false;
  return APPROVER_ADMIN_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix + "/"),
  );
}

export function EmployeeShell({
  children,
  area,
}: {
  children: React.ReactNode;
  area?: "admin" | "employee";
}) {
  const router = useRouter();
  const pathname = usePathname();
  const user = useCurrentUser();
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || isMockMode()) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.mustChangePassword) {
      router.replace("/change-password");
      return;
    }
    if (area === "admin" && !canAccessAdminPath(pathname, user)) {
      router.replace("/employee/dashboard");
    }
  }, [hydrated, user, area, pathname, router]);

  useEffect(() => {
    if (!hydrated || isMockMode() || !user?.id || user.mustChangePassword) return;
    let active = true;
    authService
      .getMe()
      .then((me) => {
        if (active) syncAuthFromUserProfile(me);
      })
      .catch(() => {
        /* 401 handled by api() interceptor */
      });
    return () => {
      active = false;
    };
  }, [hydrated, user?.id, user?.mustChangePassword]);

  const isAuthorized =
    isMockMode() ||
    (Boolean(user) &&
      !user!.mustChangePassword &&
      (area !== "admin" || canAccessAdminPath(pathname, user!)));

  if (hydrated && !isAuthorized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6 text-sm text-muted-foreground">
        Redirecting...
      </div>
    );
  }

  return (
    <div className="relative min-h-screen">
      <Suspense fallback={<div className="p-4">Loading...</div>}>
        <AppShell
          items={hydrated && user ? buildNav(user) : []}
          user={hydrated && user ? user : PLACEHOLDER_USER}
        >
          {children}
        </AppShell>
      </Suspense>
      {!hydrated && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background p-6 text-sm text-muted-foreground"
          aria-live="polite"
        >
          Loading workspace...
        </div>
      )}
    </div>
  );
}

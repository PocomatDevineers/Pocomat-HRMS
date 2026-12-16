"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { isMockMode } from "@/lib/auth";

export default function HomePage() {
  const router = useRouter();
  const user = useCurrentUser();
  // Stay silent until after hydration so we don't redirect to /login
  // on the first render when useCurrentUser always returns null (server snapshot).
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return; // wait for client-side auth state to be known

    if (!user) {
      if (!isMockMode()) {
        router.replace("/login");
      }
      return;
    }
    if (user.mustChangePassword && !isMockMode()) {
      router.replace("/change-password");
      return;
    }
    router.replace(user.role === "admin" ? "/admin/dashboard" : "/employee/dashboard");
  }, [hydrated, user, router]);

  return <div className="p-4 text-sm text-muted-foreground">Loading...</div>;
}

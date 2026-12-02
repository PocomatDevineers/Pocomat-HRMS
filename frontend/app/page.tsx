"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { isMockMode } from "@/lib/auth";

export default function HomePage() {
  const router = useRouter();
  const user = useCurrentUser();

  useEffect(() => {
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
  }, [user, router]);

  return <div className="p-4 text-sm text-muted-foreground">Loading...</div>;
}

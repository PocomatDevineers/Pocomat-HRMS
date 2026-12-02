"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getSessionUser, isMockMode } from "@/lib/auth";

export default function ProfilePage() {
  const router = useRouter();

  useEffect(() => {
    const user = getSessionUser();
    if (!user && !isMockMode()) {
      router.replace("/login");
      return;
    }
    router.replace(user?.role === "admin" ? "/admin/profile" : "/employee/profile");
  }, [router]);

  return <div className="p-6 text-sm text-muted-foreground">Redirecting to profile...</div>;
}

"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useCurrentUser } from "@/hooks/useCurrentUser";

export default function HomePage() {
  const router = useRouter();
  const user = useCurrentUser();

  useEffect(() => {
    if (!user) return;
    router.replace(user.role === "admin" ? "/admin/dashboard" : "/employee/dashboard");
  }, [user, router]);

  return <div className="p-4">Loading...</div>;
}
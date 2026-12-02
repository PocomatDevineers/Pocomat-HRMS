"use client";

import { useEffect, useState } from "react";
import ProfileClient from "@/app/profile/ProfileClient";
import { ErrorState } from "@/components/shared/ErrorState";
import { getErrorMessage } from "@/lib/errorHelpers";
import { getMyProfile } from "@/services/profileService";
import type { UserProfile } from "@/types/profile";

export default function EmployeeProfilePage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      setError(null);
      setUser(await getMyProfile());
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!user) return <div className="p-4 text-sm text-muted-foreground">Loading profile...</div>;
  return <ProfileClient user={user} />;
}

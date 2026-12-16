"use client";

import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { isMockMode } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errorHelpers";
import { DEFAULT_POLICY } from "@/lib/policy";
import { clearPolicyCache, policyService } from "@/services/policyService";
import type { CompanyPolicy } from "@/types/policy";

export interface PolicyContextValue {
  policy: CompanyPolicy;
  loading: boolean;
  error: string | null;
  isLoaded: boolean;
  reload: () => Promise<void>;
}

export const PolicyContext = createContext<PolicyContextValue>({
  policy: DEFAULT_POLICY,
  loading: false,
  error: null,
  isLoaded: false,
  reload: async () => {},
});

export function PolicyProvider({ children }: { children: React.ReactNode }) {
  const user = useCurrentUser();
  const [policy, setPolicy] = useState<CompanyPolicy>(DEFAULT_POLICY);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  const loadPolicy = useCallback(async (force = false) => {
    if (isMockMode()) {
      setPolicy(DEFAULT_POLICY);
      setError(null);
      setLoading(false);
      setIsLoaded(true);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await policyService.getPolicy({ force });
      setPolicy(data);
      setIsLoaded(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isMockMode()) {
      setPolicy(DEFAULT_POLICY);
      setError(null);
      setLoading(false);
      setIsLoaded(true);
      return;
    }

    if (!user?.id) {
      clearPolicyCache();
      setPolicy(DEFAULT_POLICY);
      setError(null);
      setLoading(false);
      setIsLoaded(false);
      return;
    }

    if (user.mustChangePassword) {
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);

    policyService
      .getPolicy()
      .then((data) => {
        if (!active) return;
        setPolicy(data);
        setIsLoaded(true);
      })
      .catch((err) => {
        if (!active) return;
        setError(getErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id, user?.mustChangePassword]);

  const reload = useCallback(async () => {
    if (!isMockMode() && (!user?.id || user.mustChangePassword)) return;
    await loadPolicy(true);
  }, [loadPolicy, user?.id, user?.mustChangePassword]);

  const value = useMemo<PolicyContextValue>(
    () => ({
      policy,
      loading,
      error,
      isLoaded,
      reload,
    }),
    [policy, loading, error, isLoaded, reload],
  );

  return <PolicyContext.Provider value={value}>{children}</PolicyContext.Provider>;
}

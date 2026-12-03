import { api } from "@/lib/api";
import { isMockMode } from "@/lib/auth";
import { DEFAULT_POLICY } from "@/lib/policy";
import type { CompanyPolicy } from "@/types/policy";

let cachedPolicy: CompanyPolicy | null = null;
let inFlightPolicy: Promise<CompanyPolicy> | null = null;

export function clearPolicyCache(): void {
  cachedPolicy = null;
  inFlightPolicy = null;
}

export const policyService = {
  async getPolicy(options?: { force?: boolean }): Promise<CompanyPolicy> {
    if (isMockMode()) {
      cachedPolicy = DEFAULT_POLICY;
      return DEFAULT_POLICY;
    }

    if (!options?.force && cachedPolicy) {
      return cachedPolicy;
    }

    if (!options?.force && inFlightPolicy) {
      return inFlightPolicy;
    }

    const request = api<CompanyPolicy>("/policy")
      .then((data) => {
        cachedPolicy = data;
        return data;
      })
      .finally(() => {
        if (inFlightPolicy === request) {
          inFlightPolicy = null;
        }
      });

    inFlightPolicy = request;
    return request;
  },
};

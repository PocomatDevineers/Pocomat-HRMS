import { api, ApiError } from "@/lib/api";

// Call only AFTER the password is changed: a forced password change also returns 403,
// which would wrongly read as "not an approver".
export async function detectApprover(): Promise<boolean> {
  try {
    await api("/leave-requests/team", { params: { page_size: 1 } });
    return true;
  } catch (e) {
    if (e instanceof ApiError && e.status === 403) return false;
    throw e;
  }
}
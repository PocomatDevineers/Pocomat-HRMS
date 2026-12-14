import { clearAuth } from "@/lib/auth";
import { clearAccessToken, getAccessToken } from "@/lib/session";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public fieldErrors: Record<string, string[]> = {},
    public code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Options = Omit<RequestInit, "body"> & {
  body?: unknown;
  params?: Record<string, string | number | undefined>;
};

const asRecord = (v: unknown): Record<string, unknown> | undefined =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined;

const toList = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : [String(v)]);

// TODO: match core ErrorEnvelopeSerializer exactly
function parseError(data: unknown, fallback: string) {
  const root = asRecord(data);
  if (!root) return { message: fallback, fieldErrors: {}, code: undefined };

  const env = asRecord(root.error) ?? root;
  const message =
    (typeof env.message === "string" && env.message) ||
    (typeof env.detail === "string" && env.detail) ||
    undefined;
  const code = typeof env.code === "string" ? env.code : undefined;

  const detailRec = asRecord(env.details) ?? asRecord(env.errors);
  const source = detailRec ?? (message ? undefined : root);
  const fieldErrors: Record<string, string[]> = {};
  if (source) {
    for (const [k, v] of Object.entries(source)) fieldErrors[k] = toList(v);
  }

  return {
    message: message ?? fieldErrors.non_field_errors?.[0] ?? Object.values(fieldErrors)[0]?.[0] ?? fallback,
    fieldErrors,
    code,
  };
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const { body, params, headers, ...rest } = options;
  const token = getAccessToken();

  const query = params
    ? "?" + new URLSearchParams(
        Object.entries(params)
          .filter(([, v]) => v !== undefined && v !== "")
          .map(([k, v]) => [k, String(v)]),
      ).toString()
    : "";

  const res = await fetch(`${BASE_URL}${path}${query}`, {
    credentials: "include", // kept for cookie-based sessions; JWT is added above when present
    ...rest,
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!res.ok) {
    let data: unknown;
    try { data = await res.json(); } catch { /* empty body */ }
    const { message, fieldErrors, code } = parseError(data, res.statusText || "Request failed");

    // 401: the login has expired. Clear it and send the user to the login page.
    if (
      res.status === 401 &&
      typeof window !== "undefined" &&
      !window.location.pathname.startsWith("/login")
    ) {
      clearAuth();
      clearAccessToken();
      window.location.assign("/login");
    }

    throw new ApiError(res.status, message, fieldErrors, code);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}
import { clearAuth } from "@/lib/auth";
import { clearAccessToken, getAccessToken } from "@/lib/session";

const BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1").replace(
  /\/$/,
  "",
);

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
  params?: Record<string, string | number | boolean | undefined>;
  skipAuthRefresh?: boolean;
};

const asRecord = (v: unknown): Record<string, unknown> | undefined =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined;

const toStringList = (v: unknown): string[] | null => {
  if (typeof v === "string") return [v];
  if (typeof v === "number" || typeof v === "boolean") return [String(v)];
  if (Array.isArray(v)) {
    const strings = v.filter(
      (item): item is string | number | boolean =>
        typeof item === "string" || typeof item === "number" || typeof item === "boolean",
    );
    return strings.length > 0 ? strings.map(String) : null;
  }
  return null;
};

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
    for (const [k, v] of Object.entries(source)) {
      const list = toStringList(v);
      if (list) fieldErrors[k] = list;
    }
  }

  return {
    message:
      message ??
      fieldErrors.non_field_errors?.[0] ??
      Object.values(fieldErrors)[0]?.[0] ??
      fallback,
    fieldErrors,
    code,
  };
}

async function performRequest(
  path: string,
  options: Options = {},
  overrideToken?: string,
): Promise<Response> {
  const { body, params, headers, skipAuthRefresh: _skip, ...rest } = options;
  const token = overrideToken ?? getAccessToken();
  const isFormData = body instanceof FormData;

  const query = params
    ? "?" +
      new URLSearchParams(
        Object.entries(params)
          .filter(([, v]) => v !== undefined && v !== "")
          .map(([k, v]) => [k, String(v)]),
      ).toString()
    : "";

  return fetch(`${BASE_URL}${path}${query}`, {
    credentials: "include",
    ...rest,
    headers: {
      ...(!isFormData && body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
  });
}

function redirectToLogin() {
  if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
    clearAuth();
    clearAccessToken();
    window.location.assign("/login");
  }
}

async function refreshAccessToken(): Promise<string | null> {
  try {
    const { getAuth, saveAuth } = await import("@/lib/auth");
    const auth = getAuth();
    if (!auth?.refresh) return null;
    const res = await fetch(`${BASE_URL}/auth/token/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: auth.refresh }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { access: string };
    saveAuth({ ...auth, access: data.access });
    return data.access;
  } catch {
    return null;
  }
}

async function throwParsedError(res: Response): Promise<never> {
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  const { message, fieldErrors, code } = parseError(data, res.statusText || "Request failed");
  if (res.status === 403 && code === "password_change_required") {
    if (typeof window !== "undefined") window.location.assign("/change-password");
  }
  throw new ApiError(res.status, message, fieldErrors, code);
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const res = await performRequest(path, options);
  if (!res.ok) {
    let data: unknown;
    try {
      data = await res.json();
    } catch {
      /* empty body */
    }
    const { message, fieldErrors, code } = parseError(data, res.statusText || "Request failed");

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

export async function apiBlob(
  path: string,
  options: Omit<Options, "body"> = {},
): Promise<Blob> {
  const res = await performRequest(path, options);
  if (!res.ok) {
    await throwParsedError(res);
  }
  return res.blob();
}

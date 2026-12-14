"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { saveAuth, clearAuth, getAuth, isMockMode, type AuthUser } from "@/lib/auth";
import { BrandContact, BrandLogo } from "@/components/layout/BrandBar";
import { ContributorsList } from "@/components/shared/ContributorsList";
import { WelcomePopup } from "@/components/auth/WelcomePopup";
import { ACCESS_TOKEN_KEY } from "@/lib/session";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";

// ─── API helpers ──────────────────────────────────────────────────────────────

/** Reads the backend's error envelope, DRF detail, or a plain message. */
async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    return data?.error?.message || data?.detail || data?.message || fallback;
  } catch {
    return res.statusText || fallback;
  }
}

async function login(email: string, password: string): Promise<AuthUser> {
  const res = await fetch(`${BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
  });

  if (!res.ok) throw new Error(await readErrorMessage(res, "Login failed"));

  const data = await res.json();
  const u = data.user ?? {};

  return {
    id: u.id,
    email: u.email,
    employee_id: u.employee_id,
    role: u.role as AuthUser["role"],
    full_name: u.full_name ?? [u.first_name, u.last_name].filter(Boolean).join(" "),
    is_approver: u.is_approver,
    // the token response carries this flag as well as the user object
    must_change_password: u.must_change_password ?? data.must_change_password,
    access: data.access,
    refresh: data.refresh,
  };
}

// TODO: confirm the path against accounts/api/urls.py
async function requestPasswordReset(email: string): Promise<string> {
  const res = await fetch(`${BASE_URL}/auth/password-reset`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email.trim().toLowerCase() }),
  });
  if (!res.ok) throw new Error(await readErrorMessage(res, "Could not send the reset email"));
  // the backend never reveals whether the address exists, so the message is always the same
  return "If that email belongs to an active account, a reset link is on its way.";
}

function homePath(user: Pick<AuthUser, "role" | "must_change_password">): string {
  if (user.must_change_password) return "/change-password";
  return user.role === "admin" ? "/admin/dashboard" : "/employee/dashboard";
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Forgot-password view
  const [forgotMode, setForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetMessage, setResetMessage] = useState("");

  // Already signed in: go straight to the right page
  useEffect(() => {
    if (isMockMode()) {
      router.replace("/employee/dashboard");
      return;
    }
    const auth = getAuth();
    if (auth?.access) router.replace(homePath(auth));
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError("");

    if (!email.trim()) {
      setError("Email is required.");
      return;
    }
    if (!password.trim()) {
      setError("Password is required.");
      return;
    }

    setLoading(true);
    try {
      const user = await login(email, password);

      clearAuth();
      saveAuth(user);
      // The api helper reads the access token from its own key. Set it AFTER saveAuth.
      if (user.access) window.localStorage.setItem(ACCESS_TOKEN_KEY, user.access);

      router.replace(homePath(user));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError("");
    setResetMessage("");

    if (!resetEmail.trim()) {
      setError("Email is required.");
      return;
    }

    setLoading(true);
    try {
      setResetMessage(await requestPasswordReset(resetEmail));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the reset email.");
    } finally {
      setLoading(false);
    }
  }

  function switchMode(toForgot: boolean) {
    setForgotMode(toForgot);
    setError("");
    setResetMessage("");
    if (toForgot) setResetEmail(email);
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background">

      {/* Brand bar: same as the dashboard header */}
      <header className="bg-primary px-4 pt-[env(safe-area-inset-top)] text-primary-foreground shadow-sm lg:px-6">
        <div className="mx-auto flex min-h-14 max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 py-2">
          <BrandLogo />
          <BrandContact showText className="ml-auto flex flex-wrap justify-end" />
        </div>
      </header>

      {/* Form */}
      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">

          <div className="mb-8 text-center">
            <h1 className="text-2xl font-bold text-foreground">Pocomat HRMS</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {forgotMode ? "Reset your password" : "Sign in to your account"}
            </p>
          </div>

          {/* Form card */}
          <div className="bg-card border-2 border-[#34B27B] rounded-xl p-6 shadow-sm space-y-4">

            {error && (
              <div
                role="alert"
                className="bg-red-50 border border-red-200 text-red-600 text-sm rounded-lg px-4 py-2"
              >
                {error}
              </div>
            )}

            {resetMessage && (
              <div
                role="status"
                className="bg-secondary border border-primary/20 text-secondary-foreground text-sm rounded-lg px-4 py-2"
              >
                {resetMessage}
              </div>
            )}

            {!forgotMode ? (
              <form onSubmit={handleSubmit} className="space-y-4">

                {/* Email */}
                <div className="flex flex-col gap-1">
                  <label htmlFor="login-email" className="text-xs font-medium text-foreground">
                    Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@pocomat.com"
                    className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>

                {/* Password */}
                <div className="flex flex-col gap-1">
                  <label htmlFor="login-password" className="text-xs font-medium text-foreground">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full px-3 py-2 pr-10 text-sm border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  {loading ? (
                    "Signing in..."
                  ) : (
                    <>
                      <LogIn size={15} />
                      Sign In
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => switchMode(true)}
                  className="w-full py-1 text-center text-xs text-primary hover:underline"
                >
                  Forgot your password?
                </button>
              </form>
            ) : (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div className="flex flex-col gap-1">
                  <label htmlFor="reset-email" className="text-xs font-medium text-foreground">
                    Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="you@pocomat.com"
                    className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full px-4 py-2.5 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  {loading ? "Sending..." : "Send reset link"}
                </button>

                <button
                  type="button"
                  onClick={() => switchMode(false)}
                  className="w-full py-1 text-center text-xs text-primary hover:underline"
                >
                  Back to sign in
                </button>
              </form>
            )}
          </div>

          {/* Hint for development only: remove before going live */}
          {process.env.NODE_ENV !== "production" && (
            <div className="mt-4 bg-muted rounded-lg p-3 text-xs text-muted-foreground space-y-1">
              <p className="font-medium text-foreground">Development accounts:</p>
              <p>Admin: <span className="font-mono">admin@pocomat.com</span></p>
              <p>Employee: <span className="font-mono">bikash.dev@pocomat.com</span></p>
              <p className="text-muted-foreground">Password: <span className="font-mono">DevPassword!123</span></p>
            </div>
          )}

        </div>
      </main>

      {/* Contributors only, like the dashboard footer */}
      <footer className="border-t border-border px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 text-center text-xs text-muted-foreground">
        <ContributorsList />
      </footer>

      <WelcomePopup />
    </div>
  );
}
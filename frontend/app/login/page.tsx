"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, KeyRound, LogIn } from "lucide-react";
import {
  clearAuth,
  getAuth,
  isMockMode,
  saveAuth,
  userProfileToAuthUser,
} from "@/lib/auth";
import { getErrorMessage } from "@/lib/errorHelpers";
import { mockEmployees } from "@/mocks/employeeMockApi";
import { authService } from "@/services/authService";

async function mockLogin(email: string, password: string) {
  await new Promise((r) => setTimeout(r, 300));
  const employee = mockEmployees.find((e) => e.email.toLowerCase() === email.toLowerCase());
  if (!employee) throw new Error("No account found with this email.");
  if (!employee.is_active) throw new Error("This account has been deactivated.");
  if (!password.trim()) throw new Error("Password is required.");

  return {
    id: employee.id,
    email: employee.email,
    employee_id: employee.employee_id,
    role: employee.role as "admin" | "employee" | "intern" | "student",
    full_name: `${employee.profile?.first_name ?? ""} ${employee.profile?.last_name ?? ""}`.trim(),
    is_approver: employee.role === "admin" || employee.departments.some((d) => d.is_manager),
    must_change_password: false,
    access: "mock_access_token",
    refresh: "mock_refresh_token",
  };
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Forgot-password view state
  const [forgotMode, setForgotMode] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetMessage, setResetMessage] = useState("");

  // Hide the form until we've checked localStorage — prevents flash when already logged in
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (isMockMode()) {
      router.replace("/employee/dashboard");
      return;
    }
    const auth = getAuth();
    if (auth?.access) {
      if (auth.must_change_password) {
        router.replace("/change-password");
      } else {
        router.replace(auth.role === "admin" ? "/admin/dashboard" : "/employee/dashboard");
      }
    } else {
      // No session — safe to show the login form
      setChecked(true);
    }
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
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
      clearAuth();
      if (isMockMode()) {
        const user = await mockLogin(email.trim(), password);
        saveAuth(user);
        router.replace(user.role === "admin" ? "/admin/dashboard" : "/employee/dashboard");
        return;
      }

      const res = await authService.login(email.trim(), password);
      const authUser = userProfileToAuthUser(res.user, {
        access: res.access,
        refresh: res.refresh,
        must_change_password: res.must_change_password,
      });
      saveAuth(authUser);

      if (authUser.must_change_password) {
        router.replace("/change-password");
      } else {
        router.replace(authUser.role === "admin" ? "/admin/dashboard" : "/employee/dashboard");
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setResetMessage("");
    if (!resetEmail.trim()) {
      setError("Email is required.");
      return;
    }
    setLoading(true);
    try {
      const res = await authService.requestPasswordReset(resetEmail.trim());
      setResetMessage(res.detail);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      {!checked ? null : (
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <Image
            src="/Pocomat Devineers Logo.jpg"
            alt="Pocomat Devineers"
            width={72}
            height={72}
            priority
            className="mx-auto mb-4 h-18 w-18 rounded-xl border border-border bg-white object-contain p-1 shadow-sm"
          />
          <h1 className="text-2xl font-bold text-foreground">Pocomat HRMS</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {forgotMode ? "Reset your password" : "Sign in to your account"}
          </p>
        </div>

        <div className="space-y-4 rounded-xl border-2 border-[#34B27B] bg-card p-6 shadow-sm">
          {error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-600">
              {error}
            </div>
          ) : null}

          {resetMessage ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-700">
              {resetMessage}
            </div>
          ) : null}

          {forgotMode ? (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-foreground">
                  Work Email <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="you@pocomat.com"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
              >
                <KeyRound size={15} />
                {loading ? "Sending reset link..." : "Send Reset Link"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setError("");
                  setResetMessage("");
                }}
                className="w-full text-center text-xs text-muted-foreground hover:text-foreground"
              >
                Back to sign in
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium text-foreground">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@pocomat.com"
                  autoComplete="email"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-foreground">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(true);
                      setResetEmail(email);
                      setError("");
                    }}
                    className="text-xs text-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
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
            </form>
          )}
        </div>

        {process.env.NODE_ENV !== "production" ? (
          <div className="mt-4 space-y-1 rounded-lg bg-muted p-3 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Development seeded accounts:</p>
            <p>
              Admin: <span className="font-mono">admin@pocomat.com</span>
            </p>
            <p>
              Manager: <span className="font-mono">maya.manager@pocomat.com</span>
            </p>
            <p>
              Employee: <span className="font-mono">bikash.dev@pocomat.com</span>
            </p>
            <p>
              Password: <span className="font-mono">DevPassword!123</span>
            </p>
          </div>
        ) : null}
      </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { saveAuth, clearAuth, getAuth } from "@/lib/auth";
import { BrandContact, BrandLogo } from "@/components/layout/BrandBar";
import { ContributorsList } from "@/components/shared/ContributorsList";
import { WelcomePopup } from "@/components/auth/WelcomePopup";
import { ACCESS_TOKEN_KEY } from "@/lib/session";

const BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";

// ─── Login function ───────────────────────────────────────────────────────────
async function login(email: string, password: string) {
  console.log("Attempting login to:", `${BASE_URL}/auth/login`);
  
  try {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    console.log("Response status:", res.status);

    if (!res.ok) {
      let errorMessage = "Login failed";
      try {
        const errorData = await res.json();
        console.error("Error response:", errorData);
        errorMessage = errorData.error?.message || errorData.detail || errorData.message || errorMessage;
      } catch {
        errorMessage = res.statusText || errorMessage;
      }
      throw new Error(errorMessage);
    }

    const data = await res.json();
    console.log("Login successful, user role:", data.user?.role);
    
    return {
      id: data.user.id,
      email: data.user.email,
      employee_id: data.user.employee_id,
      role: data.user.role as "admin" | "employee" | "intern" | "student",
      full_name: data.user.full_name,
      is_approver: data.user.is_approver,
      must_change_password: data.user.must_change_password,
      access: data.access,
      refresh: data.refresh,
    };
  } catch (err) {
    console.error("Login error:", err);
    throw err;
  }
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
      const user = await login(email, password);
      
      clearAuth();
      saveAuth(user);
      
      // Store the access token separately for the api helper
      // Do this AFTER saveAuth to ensure it doesn't get cleared
      if (user.access) {
        window.localStorage.setItem(ACCESS_TOKEN_KEY, user.access);
      }

      // Redirect based on role
      if (user.role === "admin") {
        router.push("/admin/dashboard");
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
        router.push("/employee/dashboard");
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
            <p className="mt-1 text-sm text-muted-foreground">Sign in to your account</p>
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

            </form>
          </div>

          {/* Hint for testing */}
          <div className="mt-4 bg-muted rounded-lg p-3 text-xs text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">Development accounts:</p>
            <p>Admin: <span className="font-mono">admin@pocomat.com</span></p>
            <p>Employee: <span className="font-mono">bikash.dev@pocomat.com</span></p>
            <p className="text-muted-foreground">Password: <span className="font-mono">DevPassword!123</span></p>
          </div>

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

"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { saveAuth, clearAuth, getAuth } from "@/lib/auth";
import { mockEmployees } from "@/mocks/employeeMockApi";
import { BrandContact, BrandLogo } from "@/components/layout/BrandBar";
import { ContributorsList } from "@/components/shared/ContributorsList";
import { WelcomePopup } from "@/components/auth/WelcomePopup";

// ─── Mock login function ──────────────────────────────────────────────────────
// Checks the email against mock employees.
// When real backend is ready, replace this with:
// const res = await fetch("http://localhost:8000/api/v1/auth/login", {
//   method: "POST",
//   headers: { "Content-Type": "application/json" },
//   body: JSON.stringify({ email, password }),
// })

async function mockLogin(email: string, password: string) {
  // Simulate network delay
  await new Promise((r) => setTimeout(r, 600));

  // Find employee by email
  const employee = mockEmployees.find(
    (e) => e.email.toLowerCase() === email.toLowerCase()
  );

  if (!employee) {
    throw new Error("No account found with this email.");
  }

  if (!employee.is_active) {
    throw new Error("This account has been deactivated.");
  }

  // For mock: any password works except empty
  if (!password.trim()) {
    throw new Error("Password is required.");
  }

  return {
    id: employee.id,
    email: employee.email,
    employee_id: employee.employee_id,
    role: employee.role as "admin" | "employee" | "intern",
    full_name: `${employee.profile?.first_name ?? ""} ${employee.profile?.last_name ?? ""}`.trim(),
    access: "mock_access_token",
    refresh: "mock_refresh_token",
  };
}

// ─── Login Page ───────────────────────────────────────────────────────────────

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // If already logged in redirect to correct page
  useEffect(() => {
    const auth = getAuth();
    if (auth) {
      if (auth.role === "admin") {
        router.push("/admin/users");
      } else {
        router.push("/employee/profile");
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
      const user = await mockLogin(email, password);
      clearAuth();
      saveAuth(user);

      // Redirect based on role
      if (user.role === "admin") {
        router.push("/admin/users");
      } else {
        router.push("/employee/profile");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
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

          {/* Hint for testing (remove when real login is wired) */}
          <div className="mt-4 bg-muted rounded-lg p-3 text-xs text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">Test accounts:</p>
            <p>Admin: <span className="font-mono">ashim.shrestha@pocomat.com</span></p>
            <p>Employee: <span className="font-mono">muna.gurung@pocomat.com</span></p>
            <p className="text-muted-foreground">Any password works for mock login.</p>
          </div>

        </div>
      </main>

      {/* Contributors only, like the dashboard footer */}
      <footer className="border-t border-border px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 text-center text-xs text-muted-foreground">
        <ContributorsList />
      </footer>


      <WelcomePopup />    </div>
    
  );
}
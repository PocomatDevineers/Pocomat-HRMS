"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getErrorMessage } from "@/lib/errorHelpers";
import { updateMyProfile } from "@/services/profileService";
import { userService } from "@/services/userService";
import type { UserProfile, UpdateProfilePayload } from "@/types/profile";

function initials(first: string, last: string) {
  return `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();
}

export default function EditProfileClient({ user }: { user: UserProfile }) {
  const router = useRouter();
  const p = user.profile;
  const profilePath = user.role === "admin" ? "/admin/profile" : "/employee/profile";

  const [form, setForm] = useState<UpdateProfilePayload>({
    first_name: p?.first_name ?? "",
    last_name: p?.last_name ?? "",
    phone: p?.phone ?? "",
    designation: p?.designation ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update(key: keyof UpdateProfilePayload, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError(null);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.first_name?.trim()) { setError("First name is required."); return; }
    if (!form.last_name?.trim()) { setError("Last name is required."); return; }

    setSaving(true);
    setError(null);
    try {
      await updateMyProfile({
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        phone: form.phone?.trim() ?? "",
      });
      if (
        user.role === "admin" &&
        form.designation !== undefined &&
        form.designation !== (p?.designation ?? "")
      ) {
        await userService.updateUser(user.id, { designation: form.designation });
      }
      router.push(profilePath);
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="w-full space-y-5">

      {/* ── Page header ─────────────────────────────────── */}
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary border border-primary/20 text-xs font-semibold text-primary mb-2">
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
          </svg>
          MY ACCOUNT
        </div>
        <h1 className="text-2xl font-extrabold text-foreground leading-tight">Edit Profile</h1>
        <p className="text-xs text-muted-foreground mt-1">
          Update your personal details and contact information.
        </p>
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">

        {/* ── Avatar preview card ──────────────────────── */}
        <div className="bg-card border border-border rounded-2xl shadow-sm lg:col-span-1">
          <div className="h-20 bg-gradient-to-r from-primary to-emerald-500 rounded-t-2xl relative overflow-hidden">
            <div className="absolute -top-6 -right-6 w-28 h-28 rounded-full bg-white/10 pointer-events-none" />
            <div className="absolute top-3 right-20 w-12 h-12 rounded-full bg-white/10 pointer-events-none" />
          </div>
          <div className="px-5 pb-5">
            <div className="flex items-end gap-4" style={{ marginTop: "-2rem" }}>
              <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center text-white text-xl font-extrabold ring-4 ring-card shadow-lg shrink-0">
                {initials(form.first_name ?? "", form.last_name ?? "")}
              </div>
              <div className="pb-1">
                <p className="text-sm font-bold text-foreground">
                  {form.first_name || "First"} {form.last_name || "Last"}
                </p>
                <p className="text-xs text-muted-foreground">{form.designation || "Designation"}</p>
              </div>
            </div>
          </div>
        </div>

        {/* ── Personal Information + Account + Actions ─── */}
        <div className="lg:col-span-2 space-y-5">

        {/* ── Personal Information ─────────────────────── */}
        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 shrink-0">
              <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">Personal Information</p>
              <p className="text-xs text-muted-foreground">Basic identity and contact details.</p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700">{error}</div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              label="First Name"
              required
              value={form.first_name ?? ""}
              onChange={(v) => update("first_name", v)}
              placeholder="e.g. Sneha"
            />
            <FormField
              label="Last Name"
              required
              value={form.last_name ?? ""}
              onChange={(v) => update("last_name", v)}
              placeholder="e.g. Gurung"
            />
            <FormField
              label="Phone Number"
              value={form.phone ?? ""}
              onChange={(v) => update("phone", v)}
              placeholder="+977-98XXXXXXXX"
              type="tel"
            />
            <FormField
              label="Designation"
              value={form.designation ?? ""}
              onChange={(v) => update("designation", v)}
              placeholder="e.g. Full Stack Developer"
            />
          </div>
        </div>

        {/* ── Account (read-only) ───────────────────────── */}
        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 shrink-0">
                <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">Account Details</p>
                <p className="text-xs text-muted-foreground">Managed by your administrator.</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted text-muted-foreground text-xs font-semibold shrink-0">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
              </svg>
              Read Only
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ReadOnlyField label="Work Email"   value={user.email} />
            <ReadOnlyField label="Employee ID"  value={user.employee_id} />
            <ReadOnlyField label="Role"         value={user.role} />
          </div>
        </div>

        {/* ── Actions ──────────────────────────────────── */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => router.push(profilePath)}
            className="flex-1 px-5 py-3 rounded-xl border border-border text-sm font-semibold text-foreground hover:bg-muted/50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="flex-1 px-5 py-3 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 disabled:opacity-60 transition-colors shadow-sm"
          >
            {saving ? "Saving…" : "Save Changes"}
          </button>
        </div>

        </div> {/* end lg:col-span-2 */}
      </form>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function FormField({
  label, value, onChange, placeholder, required, type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
  type?: string;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-foreground mb-1.5">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition"
      />
    </div>
  );
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold text-foreground mb-1.5">{label}</p>
      <div className="px-3.5 py-2.5 rounded-xl border border-border bg-muted/30 text-sm text-muted-foreground capitalize">
        {value || "—"}
      </div>
    </div>
  );
}

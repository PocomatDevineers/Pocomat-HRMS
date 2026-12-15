"use client";

import { useEffect, useState } from "react";
import { updateAuthTokens } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errorHelpers";
import { authService } from "@/services/authService";
import { updateMyProfile } from "@/services/profileService";
import { userService } from "@/services/userService";
import type { UserProfile, UpdateProfilePayload } from "@/types/profile";

// ── Helpers ───────────────────────────────────────────────────────────────────

const ROLE_LABEL: Record<string, string> = {
  admin: "Administrator",
  employee: "Employee",
  intern: "Intern",
  student: "Student",
};

function initials(first: string, last: string) {
  return `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();
}

function formatDate(iso: string | null | undefined) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

type Tab = "overview" | "personal" | "account" | "departments";

// ── Main component ────────────────────────────────────────────────────────────

export default function ProfileClient({ user: initialUser }: { user: UserProfile }) {
  const [user, setUser] = useState<UserProfile>(initialUser);
  useEffect(() => {
    setUser(initialUser);
  }, [initialUser]);

  const p = user.profile;

  const [tab, setTab] = useState<Tab>("overview");
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingPersonal, setEditingPersonal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [form, setForm] = useState<UpdateProfilePayload>({
    first_name: p?.first_name ?? "",
    last_name: p?.last_name ?? "",
    phone: p?.phone ?? "",
    designation: p?.designation ?? "",
  });

  useEffect(() => {
    setForm({
      first_name: user.profile?.first_name ?? "",
      last_name: user.profile?.last_name ?? "",
      phone: user.profile?.phone ?? "",
      designation: user.profile?.designation ?? "",
    });
  }, [user]);

  function updateField(key: keyof UpdateProfilePayload, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSaveSuccess(false);
  }

  async function handleSave() {
    setSaving(true);
    setApiError(null);
    try {
      let updated = await updateMyProfile({
        first_name: form.first_name,
        last_name: form.last_name,
        phone: form.phone,
      });
      if (
        user.role === "admin" &&
        form.designation !== undefined &&
        form.designation !== (user.profile?.designation ?? "")
      ) {
        updated = (await userService.updateUser(user.id, {
          designation: form.designation,
        })) as unknown as UserProfile;
      }
      setUser(updated);
      setEditingPersonal(false);
      setShowEditModal(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: unknown) {
      setApiError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  function openEdit() {
    setShowEditModal(true);
    setApiError(null);
  }

  function cancelEdit() {
    setEditingPersonal(false);
    setApiError(null);
    setForm({
      first_name: p?.first_name ?? "",
      last_name: p?.last_name ?? "",
      phone: p?.phone ?? "",
      designation: p?.designation ?? "",
    });
  }

  const dept = user.departments[0];

  const tabs: { key: Tab; label: string }[] = [
    { key: "overview",    label: "All Overview" },
    { key: "personal",    label: "Personal Info" },
    { key: "account",     label: "Account & Security" },
    { key: "departments", label: "Departments" },
  ];

  return (
    <div className="w-full space-y-5">

      {/* ── Page header ─────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary border border-primary/20 text-xs font-semibold text-primary mb-2">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
            </svg>
            MY ACCOUNT
          </div>
          <h1 className="text-2xl font-extrabold text-foreground leading-tight">My Profile</h1>
          <p className="text-xs text-muted-foreground mt-1">
            Manage your personal details, workspace credentials, and department assignments.
          </p>
        </div>
        <button
          onClick={openEdit}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors shadow-sm shrink-0 self-start"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
          Edit Profile
        </button>
      </div>

      {/* ── Success toast ───────────────────────────────── */}
      {saveSuccess && (
        <div className="rounded-xl bg-secondary border border-primary/20 px-4 py-3 text-sm text-primary font-medium flex items-center gap-2">
          <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path d="M20 6L9 17l-5-5" />
          </svg>
          Profile updated successfully.
        </div>
      )}

      {/* ── Hero card + Tabs — side by side on large screens ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">

        {/* Hero card — takes 1 column */}
        <div className="bg-card border border-border rounded-2xl shadow-sm lg:col-span-1">
        <div className="h-24 bg-gradient-to-r from-primary to-emerald-500 rounded-t-2xl relative overflow-hidden">
          <div className="absolute -top-8 -right-8 w-32 h-32 rounded-full bg-white/10 pointer-events-none" />
          <div className="absolute top-4 right-24 w-16 h-16 rounded-full bg-white/10 pointer-events-none" />
          <div className="absolute -bottom-6 left-5 w-20 h-20 rounded-full bg-white/10 pointer-events-none" />
        </div>
        <div className="px-5 pb-5">
          <div className="flex items-start justify-between" style={{ marginTop: "-2.25rem" }}>
            <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center text-white text-xl font-extrabold ring-4 ring-card shadow-lg shrink-0 z-10">
              {initials(p?.first_name ?? "", p?.last_name ?? user.email[0])}
            </div>
            <span className="mt-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary text-primary text-xs font-semibold border border-primary/20">
              <span className="w-1.5 h-1.5 rounded-full bg-primary" />
              {user.is_active ? "Active" : "Inactive"}
            </span>
          </div>
          <div className="mt-2">
            <h2 className="text-base font-extrabold text-foreground">
              {p ? `${p.first_name} ${p.last_name}` : user.email}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">{p?.designation || "—"}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted text-muted-foreground text-xs font-semibold">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
              </svg>
              {ROLE_LABEL[user.role]}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted text-muted-foreground text-xs font-semibold">
              {user.employee_id}
            </span>
          </div>
          <div className="h-px bg-border my-4" />
          <div className="space-y-3">
            <QuickRow icon={<DeptIcon />}  label="Department"   value={dept ? `${dept.department_name} (${dept.department_code})` : "—"} />
            <QuickRow icon={<CalIcon />}   label="Joined Date"  value={formatDate(p?.join_date)} />
            <QuickRow icon={<PhoneIcon />} label="Direct Phone" value={p?.phone || "—"} />
          </div>
          <div className="h-px bg-border my-4" />
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              onClick={openEdit}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-border text-sm font-medium text-foreground hover:bg-secondary/50 transition-colors"
            >
              <svg className="w-3.5 h-3.5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
              Edit Personal Info
            </button>
            <button
              onClick={() => setShowPasswordModal(true)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-border text-sm font-medium text-foreground hover:bg-secondary/50 transition-colors"
            >
              <svg className="w-3.5 h-3.5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
              </svg>
              Change Password
            </button>
          </div>
        </div>
      </div>

      {/* ── Tabs card — takes 2 columns ── */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm lg:col-span-2">
        <div className="flex border-b border-border overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => { setTab(t.key); if (t.key !== "personal") setEditingPersonal(false); }}
              className={`px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors border-b-2 ${
                tab === t.key
                  ? "text-primary border-primary"
                  : "text-muted-foreground border-transparent hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="p-5">
          {tab === "overview" && (
            <div className="space-y-6">
              <PersonalInfoSection form={form} editing={editingPersonal} saving={saving} apiError={apiError}
                onEdit={openEdit} onCancel={cancelEdit} onSave={handleSave} onChange={updateField} />
              <div className="h-px bg-border" />
              <AccountSection user={user} p={p} onChangePassword={() => setShowPasswordModal(true)} />
              <div className="h-px bg-border" />
              <DepartmentsSection departments={user.departments} />
            </div>
          )}
          {tab === "personal" && (
            <PersonalInfoSection form={form} editing={editingPersonal} saving={saving} apiError={apiError}
              onEdit={openEdit} onCancel={cancelEdit} onSave={handleSave} onChange={updateField} />
          )}
          {tab === "account" && (
            <AccountSection user={user} p={p} onChangePassword={() => setShowPasswordModal(true)} />
          )}
          {tab === "departments" && <DepartmentsSection departments={user.departments} />}
        </div>
      </div>

      </div> {/* end grid */}

      {/* ── Change Password Modal ────────────────────────── */}
      {showPasswordModal && (
        <ChangePasswordModal onClose={() => setShowPasswordModal(false)} />
      )}

      {/* ── Edit Profile Modal ───────────────────────────── */}
      {showEditModal && (
        <EditProfileModal
          form={form}
          saving={saving}
          apiError={apiError}
          onChange={updateField}
          onSave={handleSave}
          onClose={() => { setShowEditModal(false); setApiError(null); cancelEdit(); }}
        />
      )}
    </div>
  );
}

// ── Personal Info Section ─────────────────────────────────────────────────────

function PersonalInfoSection({
  form, editing, saving, apiError, onEdit, onCancel, onSave, onChange,
}: {
  form: UpdateProfilePayload;
  editing: boolean;
  saving: boolean;
  apiError: string | null;
  onEdit: () => void;
  onCancel: () => void;
  onSave: () => void;
  onChange: (key: keyof UpdateProfilePayload, value: string) => void;
}) {
  return (
    <div>
      <div className="flex items-start justify-between mb-5">
        <div className="flex items-start gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 shrink-0 mt-0.5">
            <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-bold text-foreground">Personal Information</p>
            <p className="text-xs text-muted-foreground mt-0.5">Basic identity and contact details visible to your organization.</p>
          </div>
        </div>
        {editing ? (
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={onCancel}
              className="px-3 py-1.5 rounded-lg border border-border text-xs font-medium text-foreground hover:bg-muted/50 transition-colors">
              Cancel
            </button>
            <button onClick={onSave} disabled={saving}
              className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 disabled:opacity-60 transition-colors">
              {saving ? "Saving…" : "Save Changes"}
            </button>
          </div>
        ) : (
          <button onClick={onEdit}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary/80 px-2.5 py-1.5 rounded-lg hover:bg-primary/10 transition-colors shrink-0">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
            Edit
          </button>
        )}
      </div>

      {apiError && (
        <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700">{apiError}</div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
        <EditableField label="FIRST NAME"   value={form.first_name ?? ""}  editing={editing} onChange={(v) => onChange("first_name", v)} />
        <EditableField label="LAST NAME"    value={form.last_name ?? ""}   editing={editing} onChange={(v) => onChange("last_name", v)} />
        <div>
          <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-2">PHONE NUMBER</p>
          {editing ? (
            <input value={form.phone ?? ""} onChange={(e) => onChange("phone", e.target.value)}
              placeholder="+977-98XXXXXXXX"
              className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition" />
          ) : (
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium text-foreground">{form.phone || "—"}</p>
              {form.phone && (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary">NP</span>
              )}
            </div>
          )}
        </div>
        <EditableField label="DESIGNATION"  value={form.designation ?? ""} editing={editing}
          onChange={(v) => onChange("designation", v)} placeholder="e.g. Full Stack Developer" />
      </div>
    </div>
  );
}

// ── Account & Security Section ────────────────────────────────────────────────

function AccountSection({ user, p, onChangePassword }: {
  user: UserProfile; p: UserProfile["profile"]; onChangePassword: () => void;
}) {
  const [copied, setCopied] = useState(false);
  function copyId() {
    navigator.clipboard.writeText(user.employee_id).then(() => {
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div>
      <div className="flex items-start justify-between mb-5">
        <div className="flex items-start gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 shrink-0 mt-0.5">
            <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-bold text-foreground">Account Information</p>
            <p className="text-xs text-muted-foreground mt-0.5">System identifiers, access role, and authentication activity.</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted text-muted-foreground text-xs font-semibold shrink-0">
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
          </svg>
          Admin Managed
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
        <div>
          <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-2">WORK EMAIL</p>
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-medium text-foreground break-all">{user.email}</p>
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-secondary text-primary border border-primary/20 shrink-0">
              <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path d="M20 6L9 17l-5-5" /></svg>
              Verified
            </span>
          </div>
        </div>
        <div>
          <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-2">EMPLOYEE ID</p>
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium text-foreground">{user.employee_id}</p>
            <button onClick={copyId} title="Copy" className="text-muted-foreground hover:text-primary transition-colors shrink-0">
              {copied
                ? <svg className="w-3.5 h-3.5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path d="M20 6L9 17l-5-5" /></svg>
                : <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" /></svg>
              }
            </button>
          </div>
        </div>
        <div>
          <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-2">SYSTEM ROLE</p>
          <p className="text-sm font-medium text-foreground capitalize">{user.role}</p>
        </div>
        <div>
          <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-2">JOINED DATE</p>
          <p className="text-sm font-medium text-foreground">{formatDate(p?.join_date)}</p>
        </div>
        <div>
          <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-2">LAST LOGIN</p>
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-medium text-foreground">{formatDate(user.last_login)}</p>
            {user.last_login && <span className="text-[10px] font-semibold text-muted-foreground">(Current session)</span>}
          </div>
        </div>
        <div>
          <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-2">PASSWORD CHANGED</p>
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium text-foreground">{formatDate(user.password_changed_at)}</p>
            <button onClick={onChangePassword} className="text-xs font-semibold text-primary hover:underline transition-colors shrink-0">
              Update
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Departments Section ───────────────────────────────────────────────────────

function DepartmentsSection({ departments }: { departments: UserProfile["departments"] }) {
  return (
    <div>
      <div className="flex items-start justify-between mb-5">
        <div className="flex items-start gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 shrink-0 mt-0.5">
            <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M17 20h5v-2a4 4 0 00-5-3.87M9 20H4v-2a4 4 0 015-3.87M12 12a4 4 0 100-8 4 4 0 000 8z" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-bold text-foreground">Departments</p>
            <p className="text-xs text-muted-foreground mt-0.5">Assigned organizational units and active team memberships.</p>
          </div>
        </div>
        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-muted text-muted-foreground text-xs font-semibold shrink-0">
          {departments.length} Assigned
        </span>
      </div>
      {departments.length === 0 ? (
        <p className="text-sm text-muted-foreground">No department assignments yet.</p>
      ) : (
        <div className="space-y-2.5">
          {departments.map((d) => (
            <div key={d.id} className="flex items-center gap-3 p-3.5 rounded-xl border border-border bg-accent/40">
              <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-primary/10 shrink-0">
                <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-bold text-foreground">{d.department_name}</p>
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-secondary text-primary border border-primary/20">{d.department_code}</span>
                  {d.is_manager && <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary">Manager</span>}
                </div>
                <div className="flex items-center gap-1 mt-0.5">
                  <svg className="w-3 h-3 text-muted-foreground shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
                  </svg>
                  <p className="text-xs text-muted-foreground">Member since {formatDate(d.start_date)} · Primary Department</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary text-primary text-xs font-semibold shrink-0 border border-primary/20">
                <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                Active
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Edit Profile Modal ────────────────────────────────────────────────────────

function EditProfileModal({ form, saving, apiError, onChange, onSave, onClose }: {
  form: UpdateProfilePayload;
  saving: boolean;
  apiError: string | null;
  onChange: (key: keyof UpdateProfilePayload, value: string) => void;
  onSave: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.25)", backdropFilter: "blur(4px)" }}
      onClick={onClose}
    >
      <div
        className="bg-card rounded-3xl shadow-2xl w-full max-w-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-secondary shrink-0">
              <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
              </svg>
            </div>
            <div>
              <p className="text-base font-bold text-foreground">Personal Information</p>
              <p className="text-xs text-muted-foreground mt-0.5">Basic identity and contact details visible to your organization.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-border text-sm font-semibold text-foreground hover:bg-muted/50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={onSave}
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 disabled:opacity-60 transition-colors shadow-sm"
            >
              {saving ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-6 space-y-5">
          {apiError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700">{apiError}</div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <ModalField
              label="FIRST NAME"
              value={form.first_name ?? ""}
              onChange={(v) => onChange("first_name", v)}
              placeholder="e.g. Sneha"
            />
            <ModalField
              label="LAST NAME"
              value={form.last_name ?? ""}
              onChange={(v) => onChange("last_name", v)}
              placeholder="e.g. Gurung"
            />
            <ModalField
              label="PHONE NUMBER"
              value={form.phone ?? ""}
              onChange={(v) => onChange("phone", v)}
              placeholder="+977-98XXXXXXXX"
              type="tel"
            />
            <ModalField
              label="DESIGNATION"
              value={form.designation ?? ""}
              onChange={(v) => onChange("designation", v)}
              placeholder="e.g. Full Stack Developer"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function ModalField({ label, value, onChange, placeholder, type = "text" }: {
  label: string; value: string;
  onChange: (v: string) => void;
  placeholder?: string; type?: string;
}) {
  return (
    <div>
      <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-2">{label}</p>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-4 py-3 rounded-2xl border border-border bg-secondary/40 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition"
      />
    </div>
  );
}

// ── Change Password Modal ─────────────────────────────────────────────────────

function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [show, setShow] = useState({ current: false, next: false, confirm: false });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!form.current) { setError("Current password is required."); return; }
    if (form.next.length < 10) { setError("New password must be at least 10 characters."); return; }
    if (form.next !== form.confirm) { setError("Passwords do not match."); return; }
    setSaving(true);
    try {
      const res = await authService.changePassword(form.current, form.next);
      updateAuthTokens(res.access, res.refresh, res.must_change_password);
      setSuccess(true);
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.25)", backdropFilter: "blur(4px)" }}
      onClick={onClose}
    >
      {/* Modal panel */}
      <div
        className="bg-card rounded-3xl shadow-2xl w-full max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-secondary shrink-0">
              <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
              </svg>
            </div>
            <div>
              <p className="text-base font-bold text-foreground">Change Password</p>
              <p className="text-xs text-muted-foreground">Update your account password</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-lg hover:bg-muted/50 mt-0.5"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-6">
          {success ? (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <div className="flex items-center justify-center w-14 h-14 rounded-full bg-secondary">
                <svg className="w-7 h-7 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path d="M20 6L9 17l-5-5" />
                </svg>
              </div>
              <p className="text-base font-bold text-foreground">Password Changed!</p>
              <p className="text-sm text-muted-foreground">Your password has been updated successfully.</p>
              <button
                onClick={onClose}
                className="mt-2 w-full py-3 rounded-2xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 transition-colors"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700">{error}</div>
              )}

              <PwField label="Current Password"     value={form.current} show={show.current}
                onChange={(v) => setForm((f) => ({ ...f, current: v }))}
                onToggle={() => setShow((s) => ({ ...s, current: !s.current }))} />

              <PwField label="New Password"         value={form.next}    show={show.next}
                onChange={(v) => setForm((f) => ({ ...f, next: v }))}
                onToggle={() => setShow((s) => ({ ...s, next: !s.next }))}
                hint="Must be at least 10 characters." />

              <PwField label="Confirm New Password" value={form.confirm} show={show.confirm}
                onChange={(v) => setForm((f) => ({ ...f, confirm: v }))}
                onToggle={() => setShow((s) => ({ ...s, confirm: !s.confirm }))} />

              {form.next && <StrengthBar password={form.next} />}

              {/* Buttons */}
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={onClose}
                  className="flex-1 py-3 rounded-2xl border border-border text-sm font-semibold text-foreground hover:bg-muted/50 transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={saving}
                  className="flex-1 py-3 rounded-2xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 disabled:opacity-60 transition-colors shadow-sm">
                  {saving ? "Saving…" : "Update Password"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Password input with eye toggle ────────────────────────────────────────────

function PwField({
  label, value, show, onChange, onToggle, hint,
}: {
  label: string; value: string; show: boolean;
  onChange: (v: string) => void; onToggle: () => void; hint?: string;
}) {
  return (
    <div>
      <label className="block text-sm font-semibold text-foreground mb-2">{label}</label>
      <div className="relative">
        <input
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
          className="w-full px-4 py-3 pr-11 rounded-2xl border border-border bg-secondary/40 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition"
        />
        <button
          type="button"
          onClick={onToggle}
          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary transition-colors"
        >
          {show ? (
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94" />
              <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19" />
              <line x1="1" y1="1" x2="23" y2="23" />
            </svg>
          ) : (
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
            </svg>
          )}
        </button>
      </div>
      {hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

// ── Password strength bar ─────────────────────────────────────────────────────

function StrengthBar({ password }: { password: string }) {
  const checks = [
    password.length >= 8,
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ];
  const strength = checks.filter(Boolean).length;
  const labels = ["", "Weak", "Fair", "Good", "Strong"];
  const colors = ["", "bg-red-400", "bg-orange-400", "bg-yellow-400", "bg-primary"];
  return (
    <div>
      <div className="flex gap-1 mb-1">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className={`flex-1 h-1 rounded-full transition-all ${i <= strength ? colors[strength] : "bg-border"}`} />
        ))}
      </div>
      <p className="text-[11px] text-muted-foreground">
        Strength: <span className="font-semibold text-foreground">{labels[strength] || "Too short"}</span>
      </p>
    </div>
  );
}

// ── Shared tiny components ────────────────────────────────────────────────────

function EditableField({ label, value, editing, onChange, placeholder }: {
  label: string; value: string; editing: boolean;
  onChange: (v: string) => void; placeholder?: string;
}) {
  return (
    <div>
      <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-2">{label}</p>
      {editing ? (
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
          className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition" />
      ) : (
        <p className="text-sm font-medium text-foreground">{value || "—"}</p>
      )}
    </div>
  );
}

function QuickRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-2 text-xs text-muted-foreground shrink-0">{icon}{label}</div>
      <p className="text-xs font-semibold text-foreground text-right truncate max-w-[55%]">{value}</p>
    </div>
  );
}

function DeptIcon() { return <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M17 20h5v-2a4 4 0 00-5-3.87M9 20H4v-2a4 4 0 015-3.87M12 12a4 4 0 100-8 4 4 0 000 8z" /></svg>; }
function CalIcon() { return <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>; }
function PhoneIcon() { return <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.8 19.79 19.79 0 01.5 1.18 2 2 0 012.49-.01h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L6.91 7.09a16 16 0 006 6l.76-.76a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 14.92z" /></svg>; }

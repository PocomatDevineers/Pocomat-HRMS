"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Shield, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/ErrorState";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { isMockMode } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errorHelpers";
import { departmentService } from "@/services/departmentService";
import { userService } from "@/services/userService";
import type { Department, DepartmentMembership } from "@/types/department";
import type { User } from "@/types/user";

const AVATAR_COLORS = [
  "bg-blue-500",
  "bg-purple-500",
  "bg-green-600",
  "bg-orange-500",
  "bg-teal-500",
  "bg-pink-500",
  "bg-red-500",
];

function avatarColor(str: string) {
  let hash = 0;
  for (const c of str) hash = c.charCodeAt(0) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function initials(first: string, last: string) {
  return `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase() || "U";
}

export default function AdminDepartmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [dept, setDept] = useState<Department | null>(null);
  const [members, setMembers] = useState<DepartmentMembership[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [isManager, setIsManager] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);
      const [deptRes, membersRes] = await Promise.all([
        departmentService.getDepartment(id),
        departmentService.getDepartmentMembers(id, { active_only: true, page_size: 100 }),
      ]);
      setDept(deptRes);
      setMembers(membersRes.results);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!addOpen || isMockMode()) return;
    userService
      .getUsers({ is_active: true, page_size: 100 })
      .then((res) => setAllUsers(res.results))
      .catch(() => setAllUsers([]));
  }, [addOpen]);

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!dept || !selectedUserId) return;
    setSubmitting(true);
    try {
      await departmentService.addDepartmentMember(dept.id, {
        user_id: selectedUserId,
        is_manager: isManager,
      });
      toast.success("Member added to department");
      setAddOpen(false);
      setSelectedUserId("");
      setIsManager(false);
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleManager(m: DepartmentMembership) {
    if (!dept) return;
    try {
      await departmentService.updateDepartmentMember(dept.id, m.id, {
        is_manager: !m.is_manager,
      });
      toast.success(m.is_manager ? "Manager role removed" : "Promoted to department manager");
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  async function handleRemoveMember(m: DepartmentMembership) {
    if (!dept) return;
    if (!confirm(`Remove ${m.user.first_name} ${m.user.last_name} from ${dept.name}?`)) return;
    try {
      await departmentService.removeDepartmentMember(dept.id, m.id);
      toast.success("Member removed from department");
      await load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  async function handleArchive() {
    if (!dept) return;
    if (!confirm(`Archive ${dept.name}?`)) return;
    try {
      const updated = await departmentService.archiveDepartment(dept.id);
      setDept(updated);
      toast.success("Department archived");
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  if (loading) {
    return <div className="p-6 text-sm text-muted-foreground">Loading department...</div>;
  }

  if (error || !dept) {
    return (
      <div className="max-w-3xl p-6 md:p-8">
        <ErrorState message={error || "Department not found"} onRetry={load} />
      </div>
    );
  }

  const manager = members.find((m) => m.is_manager);
  const existingUserIds = new Set(members.map((m) => m.user.id));
  const candidateUsers = allUsers.filter((u) => !existingUserIds.has(u.id));

  return (
    <div className="max-w-3xl p-6 md:p-8">
      <Link
        href="/admin/department"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-primary"
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M19 12H5M12 5l-7 7 7 7" />
        </svg>
        Back to Departments
      </Link>

      <div className="mb-5 rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10">
              <span className="text-xl font-bold text-primary">{dept.code.slice(0, 3)}</span>
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">{dept.name}</h1>
              <p className="mt-0.5 text-sm text-muted-foreground">{dept.description}</p>
            </div>
          </div>

          {manager ? (
            <div className="shrink-0 rounded-xl border border-border bg-muted/30 p-3">
              <p className="mb-2 text-xs font-semibold text-primary">Department Head</p>
              <div className="flex items-center gap-2">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full ${avatarColor(
                    manager.user.first_name || manager.user.email,
                  )} text-xs font-bold text-white`}
                >
                  {initials(manager.user.first_name, manager.user.last_name)}
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    {manager.user.first_name} {manager.user.last_name}
                  </p>
                  <p className="text-[11px] text-muted-foreground">{manager.user.employee_id}</p>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-border pt-5">
          <div className="flex items-center gap-1.5 text-sm">
            <span className="font-semibold text-foreground">{dept.active_member_count}</span>
            <span className="text-muted-foreground">Active Members</span>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              dept.is_active ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                dept.is_active ? "bg-green-500" : "bg-red-400"
              }`}
            />
            {dept.is_active ? "Active" : "Archived"}
          </span>
          <div className="ml-auto flex gap-2">
            <Link
              href={`/admin/department/edit/${dept.id}`}
              className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted/50"
            >
              Edit
            </Link>
            {dept.is_active ? (
              <button
                type="button"
                onClick={handleArchive}
                className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50"
              >
                Archive
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mb-5 rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h2 className="mb-2 text-base font-bold text-foreground">About This Department</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {dept.description || `No description provided for ${dept.name}.`}
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-base font-bold text-foreground">Team Members</h2>
          {dept.is_active && !isMockMode() ? (
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <UserPlus className="mr-1.5 h-4 w-4" />
              Add Member
            </Button>
          ) : null}
        </div>

        {members.length === 0 ? (
          <p className="text-sm text-muted-foreground">No active members.</p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-2.5 text-left">Member</th>
                  <th className="px-4 py-2.5 text-left">Employee ID</th>
                  <th className="px-4 py-2.5 text-left">Role</th>
                  <th className="px-4 py-2.5 text-left">Since</th>
                  {!isMockMode() ? <th className="px-4 py-2.5 text-right">Actions</th> : null}
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr
                    key={m.id}
                    className="border-b border-border/50 transition-colors hover:bg-muted/20"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div
                          className={`flex h-7 w-7 items-center justify-center rounded-full ${avatarColor(
                            m.user.first_name || m.user.email,
                          )} text-xs font-bold text-white`}
                        >
                          {initials(m.user.first_name, m.user.last_name)}
                        </div>
                        <div>
                          <p className="font-medium text-foreground">
                            {m.user.first_name} {m.user.last_name}
                          </p>
                          <p className="text-xs text-muted-foreground">{m.user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{m.user.employee_id}</td>
                    <td className="px-4 py-3">
                      {m.is_manager ? (
                        <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                          Manager
                        </span>
                      ) : (
                        <span className="capitalize text-muted-foreground">{m.user.role}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{m.start_date}</td>
                    {!isMockMode() ? (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleToggleManager(m)}
                            title={m.is_manager ? "Remove manager role" : "Make department manager"}
                            className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs text-foreground hover:bg-muted"
                          >
                            <Shield className="h-3 w-3" />
                            {m.is_manager ? "Demote" : "Make Manager"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(m)}
                            title="Remove from department"
                            className="rounded-md border border-red-200 p-1 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Member to {dept.name}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddMember} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-medium">User</label>
              <select
                required
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="">Select user...</option>
                {candidateUsers.map((u) => {
                  const name = [u.profile?.first_name, u.profile?.last_name]
                    .filter(Boolean)
                    .join(" ")
                    .trim();
                  return (
                    <option key={u.id} value={u.id}>
                      {name || u.email} ({u.employee_id})
                    </option>
                  );
                })}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isManager}
                onChange={(e) => setIsManager(e.target.checked)}
              />
              Assign as Department Manager
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting || !selectedUserId}>
                {submitting ? "Adding..." : "Add Member"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

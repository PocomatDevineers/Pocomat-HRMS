"use client";

import { useState } from "react";
import { PageHeader } from "@/components/shared/pageHeader";
import { UserFilters } from "@/components/users/UserFilters";
import { UserTable } from "@/components/users/UserTable";
import { UserForm } from "@/components/users/UserForm";
import { UserDetailsDialog } from "@/components/users/UserDetailsDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { useUsers } from "@/hooks/useUsers";
import { userService } from "@/services/userService";
import { getCurrentUser } from "@/lib/auth";
import type { User, UserRole, CreateUserPayload, UpdateUserPayload } from "@/types/user";
import { UserPlus, Loader2, AlertCircle, CheckCircle2, X, Copy } from "lucide-react";

// Simple toast alternative
function showToast(message: string) {
  alert(message);
}

export default function UsersPage() {
  const currentUser = getCurrentUser();
  const toast = (config: { title: string; description: string; variant?: string }) => {
    showToast(`${config.title}: ${config.description}`);
  };

  // Filters
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRole | "all">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

  // Fetch users
  const { data: usersData, loading, error, reload } = useUsers({
    search: search || undefined,
    role: roleFilter !== "all" ? roleFilter : undefined,
    is_active: statusFilter === "all" ? undefined : statusFilter === "active",
  });

  // Dialogs
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);

  // Notifications
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const users = usersData?.results || [];

  async function handleCreateUser(payload: CreateUserPayload | UpdateUserPayload) {
    setActionError(null);
    try {
      const response = await userService.createUser(payload as CreateUserPayload);
      setTempPassword(response.temporary_password);
      setNotice(
        `User created successfully! Employee ID: ${response.user.employee_id}`
      );
      reload();
      setCreateDialogOpen(false);
    } catch (err: any) {
      setActionError(err?.message || "Failed to create user");
      throw err;
    }
  }

  async function handleUpdateUser(payload: CreateUserPayload | UpdateUserPayload) {
    if (!selectedUser) return;
    setActionError(null);
    try {
      await userService.updateUser(selectedUser.id, payload as UpdateUserPayload);
      setNotice("User updated successfully!");
      reload();
      setEditDialogOpen(false);
      setSelectedUser(null);
    } catch (err: any) {
      setActionError(err?.message || "Failed to update user");
      throw err;
    }
  }

  async function handleActivateUser(user: User) {
    setActionError(null);
    try {
      await userService.activateUser(user.id, { reason: "Activated by admin" });
      setNotice(`${user.first_name} ${user.last_name} has been activated`);
      reload();
    } catch (err: any) {
      setActionError(err?.message || "Failed to activate user");
    }
  }

  async function handleDeactivateUser(user: User) {
    if (!confirm(`Are you sure you want to deactivate ${user.first_name} ${user.last_name}?`)) {
      return;
    }
    setActionError(null);
    try {
      await userService.deactivateUser(user.id, { reason: "Deactivated by admin" });
      setNotice(`${user.first_name} ${user.last_name} has been deactivated`);
      reload();
    } catch (err: any) {
      setActionError(err?.message || "Failed to deactivate user");
    }
  }

  async function handleResetPassword(user: User) {
    if (
      !confirm(
        `Reset password for ${user.first_name} ${user.last_name}? They will be forced to change it on next login.`
      )
    ) {
      return;
    }
    setActionError(null);
    try {
      const response = await userService.resetPassword(user.id, {
        reason: "Password reset by admin",
      });
      setTempPassword(response.temporary_password);
      setNotice(`Password reset for ${user.first_name} ${user.last_name}`);
      reload();
    } catch (err: any) {
      setActionError(err?.message || "Failed to reset password");
    }
  }

  function copyTempPassword() {
    if (tempPassword) {
      navigator.clipboard.writeText(tempPassword);
      toast({
        title: "Copied!",
        description: "Temporary password copied to clipboard",
      });
    }
  }

  if (error) {
    return (
      <>
        <PageHeader title="User Management" description="Manage system users and permissions" />
        <ErrorState error={error} message="Failed to load users" />
        <div className="mt-4 flex justify-center">
          <Button onClick={reload}>Retry</Button>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="User Management"
        description="Manage system users, roles, and permissions"
        actions={
          <Button onClick={() => setCreateDialogOpen(true)}>
            <UserPlus className="mr-2 h-4 w-4" />
            Create User
          </Button>
        }
      />

      {/* Notifications */}
      {notice && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-primary/20 bg-secondary/70 px-4 py-3 text-sm font-medium text-primary">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="flex-1">{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {actionError && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span className="flex-1">{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Temporary Password Alert */}
      {tempPassword && (
        <div className="mb-4 rounded-xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-900 dark:bg-orange-950">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <h4 className="font-semibold text-orange-900 dark:text-orange-100">
                Temporary Password Generated
              </h4>
              <p className="mt-1 text-sm text-orange-700 dark:text-orange-300">
                Share this password securely with the user. They will be required to change it on first login.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <code className="rounded bg-orange-100 px-3 py-2 font-mono text-sm text-orange-900 dark:bg-orange-900 dark:text-orange-100">
                  {tempPassword}
                </code>
                <Button size="sm" variant="outline" onClick={copyTempPassword}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTempPassword(null)}
              className="text-orange-700 hover:text-orange-900 dark:text-orange-300 dark:hover:text-orange-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {/* Filters */}
        <UserFilters
          search={search}
          role={roleFilter}
          status={statusFilter}
          onSearchChange={setSearch}
          onRoleChange={setRoleFilter}
          onStatusChange={setStatusFilter}
        />

        {/* Users Table */}
        {loading ? (
          <div className="flex h-96 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : users.length === 0 ? (
          <Card className="p-12">
            <EmptyState
              message="No users found"
              description="Try adjusting your filters or create a new user"
            />
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <UserTable
              users={users}
              currentUserId={currentUser.id}
              onView={(user) => {
                setSelectedUser(user);
                setDetailsDialogOpen(true);
              }}
              onEdit={(user) => {
                setSelectedUser(user);
                setEditDialogOpen(true);
              }}
              onActivate={handleActivateUser}
              onDeactivate={handleDeactivateUser}
              onResetPassword={handleResetPassword}
            />
          </Card>
        )}
      </div>

      {/* Create User Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create New User</DialogTitle>
            <DialogDescription>
              Add a new user to the system. A temporary password will be generated and must be shared
              securely.
            </DialogDescription>
          </DialogHeader>
          <UserForm
            onSubmit={handleCreateUser}
            onCancel={() => setCreateDialogOpen(false)}
            submitLabel="Create User"
          />
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>Update user information and permissions</DialogDescription>
          </DialogHeader>
          <UserForm
            user={selectedUser || undefined}
            onSubmit={handleUpdateUser}
            onCancel={() => {
              setEditDialogOpen(false);
              setSelectedUser(null);
            }}
            submitLabel="Save Changes"
          />
        </DialogContent>
      </Dialog>

      {/* User Details Dialog */}
      <UserDetailsDialog
        user={selectedUser}
        open={detailsDialogOpen}
        onClose={() => {
          setDetailsDialogOpen(false);
          setSelectedUser(null);
        }}
      />
    </>
  );
}

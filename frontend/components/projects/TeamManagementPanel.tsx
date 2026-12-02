"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Mail, Shield, User as UserIcon, UserMinus, UserPlus, Users } from "lucide-react";
import { ProjectMemberBadge } from "@/components/projects/ProjectMemberBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { isMockMode } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { canManageProjectMembers } from "@/lib/projectAccess";
import { userService } from "@/services/userService";
import type { SessionUser } from "@/types/auth";
import type { MyProject, Project, ProjectMember, ProjectMemberRole } from "@/types/project";

interface UserOption {
  id: string;
  name: string;
  email: string;
  employeeId: string;
}

const MOCK_AVAILABLE_USERS: UserOption[] = [
  { id: "10000000-0000-0000-0000-000000000001", name: "Sneha Gurung", email: "sneha.gurung@pocomat.com", employeeId: "EMP0001" },
  { id: "10000000-0000-0000-0000-000000000002", name: "Anish Raman", email: "anish.raman@pocomat.com", employeeId: "EMP0002" },
  { id: "10000000-0000-0000-0000-000000000003", name: "Rajesh Thapa", email: "rajesh.thapa@pocomat.com", employeeId: "EMP0003" },
];

interface Props {
  project: MyProject | Project;
  members: ProjectMember[];
  currentUser: SessionUser;
  loading?: boolean;
  onAddMember: (userId: string, role: ProjectMemberRole) => Promise<void>;
  onRemoveMember: (userId: string) => Promise<void>;
}

export function TeamManagementPanel({
  project,
  members,
  currentUser,
  loading = false,
  onAddMember,
  onRemoveMember,
}: Props) {
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedRole, setSelectedRole] = useState<ProjectMemberRole>("member");
  const [addPending, setAddPending] = useState(false);
  const [removePending, setRemovePending] = useState<string | null>(null);
  const [allUsers, setAllUsers] = useState<UserOption[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);

  const isLeadFromMembers = members.some(
    (m) => m.user.id === currentUser.id && m.role_in_project === "lead" && m.is_active,
  );
  const canManage = canManageProjectMembers(currentUser, project) || isLeadFromMembers;

  useEffect(() => {
    if (!addDialogOpen || !canManage) return;
    if (isMockMode()) {
      setAllUsers(MOCK_AVAILABLE_USERS);
      return;
    }
    let active = true;
    setUsersLoading(true);
    userService
      .getUsers({ is_active: true, page_size: 100 })
      .then((res) => {
        if (!active) return;
        setAllUsers(
          res.results.map((u) => ({
            id: u.id,
            name:
              [u.profile?.first_name, u.profile?.last_name].filter(Boolean).join(" ").trim() ||
              u.email,
            email: u.email,
            employeeId: u.employee_id,
          })),
        );
      })
      .catch(() => {
        if (active) setAllUsers([]);
      })
      .finally(() => {
        if (active) setUsersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [addDialogOpen, canManage]);

  const memberUserIds = useMemo(() => new Set(members.map((m) => m.user.id)), [members]);
  const availableUsers = useMemo(
    () => allUsers.filter((u) => !memberUserIds.has(u.id)),
    [allUsers, memberUserIds],
  );
  const userSelectItems = useMemo(
    () => availableUsers.map((u) => ({ value: u.id, label: `${u.name} (${u.employeeId})` })),
    [availableUsers],
  );
  const roleItems = useMemo(
    () => [
      { value: "member", label: "Member" },
      { value: "lead", label: "Lead" },
    ],
    [],
  );

  async function handleAddMember() {
    if (!selectedUserId) return;
    setAddPending(true);
    try {
      await onAddMember(selectedUserId, selectedRole);
      setAddDialogOpen(false);
      setSelectedUserId("");
      setSelectedRole("member");
    } finally {
      setAddPending(false);
    }
  }

  async function handleRemoveMember(userId: string, userName: string) {
    if (!confirm(`Remove ${userName} from the project team?`)) return;
    setRemovePending(userId);
    try {
      await onRemoveMember(userId);
    } finally {
      setRemovePending(null);
    }
  }

  return (
    <Card className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-primary" />
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Team Members
          </h3>
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
            {members.length}
          </span>
        </div>

        {canManage ? (
          <Button size="sm" onClick={() => setAddDialogOpen(true)}>
            <UserPlus className="mr-2 h-4 w-4" />
            Add Member
          </Button>
        ) : null}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : members.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-muted/30 py-8 text-center">
          <Users className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No team members yet</p>
          {canManage ? (
            <Button
              size="sm"
              variant="outline"
              className="mt-3"
              onClick={() => setAddDialogOpen(true)}
            >
              <UserPlus className="mr-2 h-4 w-4" />
              Add First Member
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3">
          {members.map((member) => {
            const isCurrentUser = member.user.id === currentUser.id;
            const isPending = removePending === member.user.id;
            const fullName =
              [member.user.first_name, member.user.last_name].filter(Boolean).join(" ").trim() ||
              member.user.email;

            return (
              <div
                key={member.id}
                className={`flex items-center justify-between rounded-lg border p-3 ${
                  isCurrentUser ? "border-primary/40 bg-primary/5" : ""
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                    {member.user.first_name?.[0] || ""}
                    {member.user.last_name?.[0] || ""}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">
                      {fullName}
                      {isCurrentUser && <span className="ml-1 text-xs text-muted-foreground">(You)</span>}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Mail className="h-3 w-3" />
                        {member.user.email}
                      </span>
                      {member.joined_at && (
                        <span>• Joined {formatDate(member.joined_at, "MMM d, yyyy")}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <ProjectMemberBadge role={member.role_in_project} />
                  {canManage && !isCurrentUser ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveMember(member.user.id, fullName)}
                      disabled={isPending}
                    >
                      {isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <UserMinus className="h-4 w-4" />
                      )}
                    </Button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Team Member</DialogTitle>
            <DialogDescription>
              Select a user and assign their role in the project.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="add-user">
                User <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <UserIcon className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Select
                  items={userSelectItems}
                  value={selectedUserId || null}
                  onValueChange={(value) => setSelectedUserId(value ?? "")}
                  disabled={usersLoading}
                >
                  <SelectTrigger id="add-user" className="h-11 pl-9 sm:h-10">
                    <SelectValue
                      placeholder={usersLoading ? "Loading users..." : "Select a user"}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {availableUsers.length === 0 ? (
                      <div className="p-2 text-sm text-muted-foreground">
                        {usersLoading ? "Loading..." : "No eligible users available"}
                      </div>
                    ) : (
                      availableUsers.map((user) => (
                        <SelectItem key={user.id} value={user.id}>
                          {user.name} ({user.employeeId})
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="add-role">
                Role <span className="text-destructive">*</span>
              </Label>
              <div className="relative">
                <Shield className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Select
                  items={roleItems}
                  value={selectedRole}
                  onValueChange={(value) => setSelectedRole((value as ProjectMemberRole) || "member")}
                >
                  <SelectTrigger id="add-role" className="h-11 pl-9 sm:h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="member">Member</SelectItem>
                    <SelectItem value="lead">Lead</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setAddDialogOpen(false)}
              disabled={addPending}
            >
              Cancel
            </Button>
            <Button
              onClick={handleAddMember}
              disabled={!selectedUserId || addPending || availableUsers.length === 0}
            >
              {addPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Adding...
                </>
              ) : (
                <>
                  <UserPlus className="mr-2 h-4 w-4" />
                  Add Member
                </>
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

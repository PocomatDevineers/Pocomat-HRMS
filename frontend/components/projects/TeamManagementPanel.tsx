"use client";

import { useState } from "react";
import { UserPlus, UserMinus, Users, Shield, User as UserIcon, Mail, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { ProjectMemberBadge } from "@/components/projects/ProjectMemberBadge";
import { canManageProjectMembers } from "@/lib/projectAccess";
import { formatDate } from "@/lib/dates";
import type { SessionUser } from "@/types/auth";
import type { Project, MyProject, ProjectMember, ProjectMemberRole } from "@/types/project";

interface Props {
  project: MyProject | Project;
  members: ProjectMember[];
  currentUser: SessionUser;
  loading?: boolean;
  onAddMember: (userId: string, role: ProjectMemberRole) => Promise<void>;
  onRemoveMember: (userId: string) => Promise<void>;
}

// Mock users for demo - in real app, would fetch from API
const AVAILABLE_USERS = [
  { id: "10000000-0000-0000-0000-000000000001", name: "Sneha Gurung", email: "sneha.gurung@pocomat.com", employeeId: "EMP0001" },
  { id: "10000000-0000-0000-0000-000000000002", name: "Anish Raman", email: "anish.raman@pocomat.com", employeeId: "EMP0002" },
  { id: "10000000-0000-0000-0000-000000000003", name: "Rajesh Thapa", email: "rajesh.thapa@pocomat.com", employeeId: "EMP0003" },
];

export function TeamManagementPanel({ project, members, currentUser, loading = false, onAddMember, onRemoveMember }: Props) {
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedRole, setSelectedRole] = useState<ProjectMemberRole>("member");
  const [addPending, setAddPending] = useState(false);
  const [removePending, setRemovePending] = useState<string | null>(null);

  const canManage = canManageProjectMembers(currentUser, project);
  
  // Filter out users who are already members
  const memberUserIds = new Set(members.map(m => m.user.id));
  const availableUsers = AVAILABLE_USERS.filter(u => !memberUserIds.has(u.id));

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

        {canManage && (
          <Button size="sm" onClick={() => setAddDialogOpen(true)}>
            <UserPlus className="mr-2 h-4 w-4" />
            Add Member
          </Button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : members.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-muted/30 py-8 text-center">
          <Users className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No team members yet</p>
          {canManage && (
            <Button size="sm" variant="outline" className="mt-3" onClick={() => setAddDialogOpen(true)}>
              <UserPlus className="mr-2 h-4 w-4" />
              Add First Member
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {members.map((member) => {
            const isCurrentUser = member.user.id === currentUser.id;
            const isPending = removePending === member.user.id;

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
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium">
                        {member.user.first_name} {member.user.last_name}
                        {isCurrentUser && <span className="text-xs text-muted-foreground">(You)</span>}
                      </p>
                    </div>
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
                  {canManage && !isCurrentUser && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemoveMember(member.user.id, `${member.user.first_name} ${member.user.last_name}`)}
                      disabled={isPending}
                    >
                      {isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <UserMinus className="h-4 w-4" />
                      )}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Member Dialog */}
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
                <Select value={selectedUserId} onValueChange={(value) => setSelectedUserId(value ?? "")}>
                  <SelectTrigger id="add-user" className="h-11 pl-9 sm:h-10">
                    <SelectValue placeholder="Select a user" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableUsers.length === 0 ? (
                      <div className="p-2 text-sm text-muted-foreground">All users are already members</div>
                    ) : (
                      availableUsers.map((user) => (
                        <SelectItem key={user.id} value={user.id}>
                          <div>
                            <p className="font-medium">{user.name}</p>
                            <p className="text-xs text-muted-foreground">{user.email}</p>
                          </div>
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
                <Select value={selectedRole} onValueChange={(value) => setSelectedRole(value as ProjectMemberRole)}>
                  <SelectTrigger id="add-role" className="h-11 pl-9 sm:h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="member">
                      <div>
                        <p className="font-medium">Member</p>
                        <p className="text-xs text-muted-foreground">Regular team member</p>
                      </div>
                    </SelectItem>
                    <SelectItem value="lead">
                      <div>
                        <p className="font-medium">Lead</p>
                        <p className="text-xs text-muted-foreground">Can manage the project and team</p>
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="rounded-lg border border-primary/20 bg-secondary/40 p-3 text-sm text-muted-foreground">
              <p className="mb-1 font-medium text-foreground">About roles:</p>
              <ul className="space-y-1 text-xs">
                <li>• <strong>Members</strong> can view the project and complete assigned tasks</li>
                <li>• <strong>Leads</strong> can also manage team members and assign tasks</li>
              </ul>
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

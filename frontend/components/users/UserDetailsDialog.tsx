"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { UserRoleBadge } from "./UserRoleBadge";
import { UserStatusBadge } from "./UserStatusBadge";
import type { User } from "@/types/user";
import { format } from "date-fns";
import { Mail, Phone, Calendar, MapPin, User as UserIcon, Briefcase, Users } from "lucide-react";

interface Props {
  user: User | null;
  open: boolean;
  onClose: () => void;
}

export function UserDetailsDialog({ user, open, onClose }: Props) {
  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>User Details</DialogTitle>
          <DialogDescription>Complete information about the user account</DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-lg font-semibold">
                {user.first_name} {user.last_name}
              </h3>
              <p className="text-sm text-muted-foreground">{user.email}</p>
              <p className="mt-1 font-mono text-xs text-muted-foreground">ID: {user.employee_id}</p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <UserStatusBadge isActive={user.is_active} />
              <UserRoleBadge role={user.role} />
            </div>
          </div>

          {/* Professional Info */}
          <div className="space-y-3 rounded-lg border p-4">
            <h4 className="text-sm font-semibold text-muted-foreground">Professional Information</h4>
            
            <div className="grid gap-3 md:grid-cols-2">
              <div className="flex items-start gap-2">
                <Briefcase className="mt-0.5 h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Designation</p>
                  <p className="text-sm font-medium">{user.profile.designation}</p>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Calendar className="mt-0.5 h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Join Date</p>
                  <p className="text-sm font-medium">
                    {format(new Date(user.profile.join_date), "MMM d, yyyy")}
                  </p>
                </div>
              </div>
            </div>

            {user.departments.length > 0 && (
              <div className="flex items-start gap-2 pt-2">
                <Users className="mt-0.5 h-4 w-4 text-muted-foreground" />
                <div className="flex-1">
                  <p className="text-xs text-muted-foreground">Departments</p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {user.departments.map((dept) => (
                      <span
                        key={dept.id}
                        className="inline-flex items-center rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                      >
                        {dept.name} ({dept.code})
                        {dept.is_manager && " — Manager"}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Personal Info */}
          <div className="space-y-3 rounded-lg border p-4">
            <h4 className="text-sm font-semibold text-muted-foreground">Personal Information</h4>
            
            <div className="grid gap-3 md:grid-cols-2">
              {user.profile.phone && (
                <div className="flex items-start gap-2">
                  <Phone className="mt-0.5 h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Phone</p>
                    <p className="text-sm font-medium">{user.profile.phone}</p>
                  </div>
                </div>
              )}

              {user.profile.birth_date && (
                <div className="flex items-start gap-2">
                  <Calendar className="mt-0.5 h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Birth Date</p>
                    <p className="text-sm font-medium">
                      {format(new Date(user.profile.birth_date), "MMM d, yyyy")}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {user.profile.address && (
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">Address</p>
                  <p className="text-sm">{user.profile.address}</p>
                </div>
              </div>
            )}
          </div>

          {/* Emergency Contact */}
          {(user.profile.emergency_contact_name || user.profile.emergency_contact_phone) && (
            <div className="space-y-3 rounded-lg border p-4">
              <h4 className="text-sm font-semibold text-muted-foreground">Emergency Contact</h4>
              
              <div className="grid gap-3 md:grid-cols-2">
                {user.profile.emergency_contact_name && (
                  <div className="flex items-start gap-2">
                    <UserIcon className="mt-0.5 h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Name</p>
                      <p className="text-sm font-medium">{user.profile.emergency_contact_name}</p>
                    </div>
                  </div>
                )}

                {user.profile.emergency_contact_phone && (
                  <div className="flex items-start gap-2">
                    <Phone className="mt-0.5 h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Phone</p>
                      <p className="text-sm font-medium">{user.profile.emergency_contact_phone}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Account Info */}
          <div className="space-y-2 rounded-lg bg-muted p-3 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Created At:</span>
              <span className="font-medium">{format(new Date(user.created_at), "MMM d, yyyy HH:mm")}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Last Updated:</span>
              <span className="font-medium">{format(new Date(user.updated_at), "MMM d, yyyy HH:mm")}</span>
            </div>
            {user.password_changed_at && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Password Changed:</span>
                <span className="font-medium">
                  {format(new Date(user.password_changed_at), "MMM d, yyyy HH:mm")}
                </span>
              </div>
            )}
            {user.must_change_password && (
              <div className="mt-2 rounded border border-orange-200 bg-orange-50 px-2 py-1 text-orange-700 dark:border-orange-900 dark:bg-orange-950 dark:text-orange-300">
                ⚠️ Password change required on next login
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

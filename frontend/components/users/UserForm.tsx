"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { User, CreateUserPayload, UpdateUserPayload, UserRole } from "@/types/user";
import { Loader2 } from "lucide-react";

interface Props {
  user?: User;
  onSubmit: (payload: CreateUserPayload | UpdateUserPayload) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
}

const MAX_DESIGNATION = 120;
const MAX_PHONE = 30;
const MAX_NAME = 100;

export function UserForm({ user, onSubmit, onCancel, submitLabel = "Save" }: Props) {
  const isEditMode = !!user;

  const [firstName, setFirstName] = useState(user?.profile?.first_name || "");
  const [lastName, setLastName] = useState(user?.profile?.last_name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [role, setRole] = useState<UserRole>(user?.role || "employee");
  const [designation, setDesignation] = useState(user?.profile?.designation || "");
  const [phone, setPhone] = useState(user?.profile?.phone || "");
  const [joinDate, setJoinDate] = useState(user?.profile?.join_date || "");
  const [notes, setNotes] = useState(user?.profile?.notes || "");
  const [reason, setReason] = useState("");

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  const roleChanged = isEditMode && user?.role !== role;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;

    const validationErrors: Record<string, string> = {};

    if (!firstName.trim()) validationErrors.firstName = "First name is required";
    if (!lastName.trim()) validationErrors.lastName = "Last name is required";
    if (!designation.trim()) validationErrors.designation = "Designation is required";

    if (firstName.length > MAX_NAME) validationErrors.firstName = `Max ${MAX_NAME} characters`;
    if (lastName.length > MAX_NAME) validationErrors.lastName = `Max ${MAX_NAME} characters`;
    if (designation.length > MAX_DESIGNATION) validationErrors.designation = `Max ${MAX_DESIGNATION} characters`;
    if (phone.length > MAX_PHONE) validationErrors.phone = `Max ${MAX_PHONE} characters`;

    if (roleChanged && !reason.trim()) {
      validationErrors.reason = "Reason is required when changing role";
    }

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setPending(true);

    try {
      if (isEditMode) {
        const payload: UpdateUserPayload = {
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email: email.trim() || undefined,
          role,
          designation: designation.trim(),
          phone: phone.trim(),
          notes: notes.trim(),
        };
        if (roleChanged) {
          payload.reason = reason.trim();
        }
        await onSubmit(payload);
      } else {
        const payload: CreateUserPayload = {
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email: email.trim() || undefined,
          role,
          designation: designation.trim(),
          phone: phone.trim(),
          join_date: joinDate || undefined,
          notes: notes.trim(),
        };
        await onSubmit(payload);
      }
    } catch (error) {
      console.error("Form submission failed:", error);
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        <h3 className="font-semibold">Basic Information</h3>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="firstName">
              First Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="firstName"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="John"
              maxLength={MAX_NAME}
              disabled={pending}
            />
            {errors.firstName && <p className="text-xs text-destructive">{errors.firstName}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="lastName">
              Last Name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="lastName"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Doe"
              maxLength={MAX_NAME}
              disabled={pending}
            />
            {errors.lastName && <p className="text-xs text-destructive">{errors.lastName}</p>}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="email">
              Email {!isEditMode && "(Optional - auto-generated)"}
            </Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="john.doe@pocomat.com"
              disabled={pending}
            />
            {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="role">
              Role <span className="text-destructive">*</span>
            </Label>
            <Select value={role} onValueChange={(v) => setRole(v as UserRole)} disabled={pending}>
              <SelectTrigger id="role">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="employee">Employee</SelectItem>
                <SelectItem value="intern">Intern</SelectItem>
                <SelectItem value="student">Student</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
              </SelectContent>
            </Select>
            {errors.role && <p className="text-xs text-destructive">{errors.role}</p>}
          </div>
        </div>

        {roleChanged && (
          <div className="space-y-2 rounded-lg border border-orange-200 bg-orange-50 p-4 dark:border-orange-900 dark:bg-orange-950">
            <Label htmlFor="reason">
              Reason for Role Change <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why the role is being changed..."
              rows={2}
              disabled={pending}
            />
            {errors.reason && <p className="text-xs text-destructive">{errors.reason}</p>}
          </div>
        )}
      </div>

      <div className="space-y-4">
        <h3 className="font-semibold">Professional Information</h3>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="designation">
              Designation <span className="text-destructive">*</span>
            </Label>
            <Input
              id="designation"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              placeholder="Software Engineer"
              maxLength={MAX_DESIGNATION}
              disabled={pending}
            />
            {errors.designation && <p className="text-xs text-destructive">{errors.designation}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+977-9800000001"
              maxLength={MAX_PHONE}
              disabled={pending}
            />
          </div>
        </div>

        {!isEditMode && (
          <div className="space-y-2">
            <Label htmlFor="joinDate">Join Date</Label>
            <Input
              id="joinDate"
              type="date"
              value={joinDate}
              onChange={(e) => setJoinDate(e.target.value)}
              disabled={pending}
            />
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="notes">Notes</Label>
          <Textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional HR notes..."
            rows={2}
            disabled={pending}
          />
        </div>
      </div>

      <div className="flex justify-end gap-3 border-t pt-4">
        <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

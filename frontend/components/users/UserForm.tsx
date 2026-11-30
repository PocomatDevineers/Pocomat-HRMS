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
  user?: User; // If provided, edit mode; otherwise create mode
  onSubmit: (payload: CreateUserPayload | UpdateUserPayload) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
}

const MAX_DESIGNATION = 100;
const MAX_PHONE = 20;
const MAX_ADDRESS = 500;
const MAX_NAME = 50;

export function UserForm({ user, onSubmit, onCancel, submitLabel = "Save" }: Props) {
  const isEditMode = !!user;

  const [firstName, setFirstName] = useState(user?.first_name || "");
  const [lastName, setLastName] = useState(user?.last_name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [role, setRole] = useState<UserRole>(user?.role || "employee");
  const [designation, setDesignation] = useState(user?.profile.designation || "");
  const [phone, setPhone] = useState(user?.profile.phone || "");
  const [joinDate, setJoinDate] = useState(user?.profile.join_date || "");
  const [birthDate, setBirthDate] = useState(user?.profile.birth_date || "");
  const [address, setAddress] = useState(user?.profile.address || "");
  const [emergencyName, setEmergencyName] = useState(user?.profile.emergency_contact_name || "");
  const [emergencyPhone, setEmergencyPhone] = useState(user?.profile.emergency_contact_phone || "");
  const [reason, setReason] = useState(""); // For role changes
  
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
    if (address.length > MAX_ADDRESS) validationErrors.address = `Max ${MAX_ADDRESS} characters`;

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
          phone: phone.trim() || undefined,
          birth_date: birthDate || null,
          address: address.trim() || undefined,
          emergency_contact_name: emergencyName.trim() || undefined,
          emergency_contact_phone: emergencyPhone.trim() || undefined,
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
          phone: phone.trim() || undefined,
          join_date: joinDate || undefined,
          birth_date: birthDate || null,
          address: address.trim() || undefined,
          emergency_contact_name: emergencyName.trim() || undefined,
          emergency_contact_phone: emergencyPhone.trim() || undefined,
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
      {/* Basic Information */}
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

      {/* Professional Information */}
      <div className="space-y-4">
        <h3 className="font-semibold">Professional Information</h3>
        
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
          <p className="text-xs text-muted-foreground">
            {designation.length}/{MAX_DESIGNATION}
          </p>
          {errors.designation && <p className="text-xs text-destructive">{errors.designation}</p>}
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
      </div>

      {/* Personal Information */}
      <div className="space-y-4">
        <h3 className="font-semibold">Personal Information</h3>
        
        <div className="grid gap-4 md:grid-cols-2">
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

          <div className="space-y-2">
            <Label htmlFor="birthDate">Birth Date</Label>
            <Input
              id="birthDate"
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              disabled={pending}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="address">Address</Label>
          <Textarea
            id="address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Street address, city, country..."
            rows={2}
            maxLength={MAX_ADDRESS}
            disabled={pending}
          />
          <p className="text-xs text-muted-foreground">
            {address.length}/{MAX_ADDRESS}
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="emergencyName">Emergency Contact Name</Label>
            <Input
              id="emergencyName"
              value={emergencyName}
              onChange={(e) => setEmergencyName(e.target.value)}
              placeholder="Jane Doe"
              disabled={pending}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="emergencyPhone">Emergency Contact Phone</Label>
            <Input
              id="emergencyPhone"
              type="tel"
              value={emergencyPhone}
              onChange={(e) => setEmergencyPhone(e.target.value)}
              placeholder="+977-9800000002"
              maxLength={MAX_PHONE}
              disabled={pending}
            />
          </div>
        </div>
      </div>

      {/* Actions */}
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

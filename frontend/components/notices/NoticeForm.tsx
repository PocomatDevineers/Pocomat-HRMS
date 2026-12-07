"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { NoticePriority } from "@/types/notice";

interface NoticeFormProps {
  onSubmit: (data: NoticeFormData) => Promise<void>;
  onCancel?: () => void;
  submitting?: boolean;
}

export interface NoticeFormData {
  title: string;
  body: string;
  priority: NoticePriority;
  publishedAt: string;
  expiresAt: string | null;
}

export function NoticeForm({ onSubmit, onCancel, submitting = false }: NoticeFormProps) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<NoticePriority>("normal");
  const [publishedAt, setPublishedAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");

  const [errors, setErrors] = useState<Partial<Record<keyof NoticeFormData, string>>>({});

  const validate = (): boolean => {
    const newErrors: Partial<Record<keyof NoticeFormData, string>> = {};

    if (!title.trim()) {
      newErrors.title = "Title is required";
    } else if (title.length > 100) {
      newErrors.title = "Title must be 100 characters or less";
    }

    if (!body.trim()) {
      newErrors.body = "Message is required";
    } else if (body.length > 1000) {
      newErrors.body = "Message must be 1000 characters or less";
    }

    if (!publishedAt) {
      newErrors.publishedAt = "Publish date and time is required";
    }

    if (expiresAt && publishedAt) {
      const publishDate = new Date(publishedAt);
      const expireDate = new Date(expiresAt);
      if (expireDate <= publishDate) {
        newErrors.expiresAt = "Expiry must be after publish date";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const data: NoticeFormData = {
      title: title.trim(),
      body: body.trim(),
      priority,
      publishedAt: new Date(publishedAt).toISOString(),
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
    };

    await onSubmit(data);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Title */}
      <div className="space-y-2">
        <Label htmlFor="title">
          Title <span className="text-destructive">*</span>
        </Label>
        <Input
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Enter notice title"
          maxLength={100}
          disabled={submitting}
        />
        {errors.title && <p className="text-sm text-destructive">{errors.title}</p>}
        <p className="text-xs text-muted-foreground">
          {title.length}/100 characters
        </p>
      </div>

      {/* Message */}
      <div className="space-y-2">
        <Label htmlFor="body">
          Message <span className="text-destructive">*</span>
        </Label>
        <Textarea
          id="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Enter notice message"
          rows={4}
          maxLength={1000}
          disabled={submitting}
        />
        {errors.body && <p className="text-sm text-destructive">{errors.body}</p>}
        <p className="text-xs text-muted-foreground">
          {body.length}/1000 characters
        </p>
      </div>

      {/* Priority */}
      <div className="space-y-2">
        <Label htmlFor="priority">
          Priority <span className="text-destructive">*</span>
        </Label>
        <Select value={priority} onValueChange={(v) => setPriority(v as NoticePriority)} disabled={submitting}>
          <SelectTrigger id="priority">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="normal">Normal</SelectItem>
            <SelectItem value="urgent">Urgent</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Publish Date & Time */}
      <div className="space-y-2">
        <Label htmlFor="publishedAt">
          Publish Date & Time <span className="text-destructive">*</span>
        </Label>
        <Input
          id="publishedAt"
          type="datetime-local"
          value={publishedAt}
          onChange={(e) => setPublishedAt(e.target.value)}
          disabled={submitting}
        />
        {errors.publishedAt && (
          <p className="text-sm text-destructive">{errors.publishedAt}</p>
        )}
      </div>

      {/* Expiry Date & Time (Optional) */}
      <div className="space-y-2">
        <Label htmlFor="expiresAt">Expiry Date & Time (Optional)</Label>
        <Input
          id="expiresAt"
          type="datetime-local"
          value={expiresAt}
          onChange={(e) => setExpiresAt(e.target.value)}
          disabled={submitting}
        />
        {errors.expiresAt && <p className="text-sm text-destructive">{errors.expiresAt}</p>}
        <p className="text-xs text-muted-foreground">
          Leave empty for notices that never expire
        </p>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={submitting}>
          {submitting ? "Creating..." : "Create Notice"}
        </Button>
      </div>
    </form>
  );
}

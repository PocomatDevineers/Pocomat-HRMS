"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "destructive";
  requireReason?: boolean;
  minReasonLength?: number;
  onConfirm: (reason?: string) => Promise<void>;
}

/**
 * Reusable confirmation dialog with optional required textarea.
 * - Controlled via `open` and `onOpenChange`
 * - Async `onConfirm` - dialog stays open during loading and on error
 * - Optional destructive variant (red confirm button)
 * - Optional required textarea with min length validation
 * - Shows inline error if `onConfirm` throws
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "default",
  requireReason = false,
  minReasonLength = 10,
  onConfirm,
}: ConfirmDialogProps) {
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleConfirm = async () => {
    setError("");

    if (requireReason && reason.trim().length < minReasonLength) {
      setError(`Please provide a reason (at least ${minReasonLength} characters)`);
      return;
    }

    setLoading(true);
    try {
      await onConfirm(requireReason ? reason : undefined);
      // Success - parent closes dialog and handles post-action
      setReason("");
      setError("");
    } catch (err) {
      // Show error, keep dialog open
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (!loading) {
      setReason("");
      setError("");
      onOpenChange(false);
    }
  };

  return (
    <Dialog 
    open={open} onOpenChange={(next) => {
      if (next) onOpenChange(true)
        else handleCancel()
    }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Error display */}
          {error && (
            <div
              className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive"
              role="alert"
            >
              {error}
            </div>
          )}

          {/* Optional reason textarea */}
          {requireReason && (
            <div className="space-y-2">
              <Label htmlFor="confirm-reason">
                Reason <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="confirm-reason"
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Enter reason..."
                rows={4}
                maxLength={500}
                disabled={loading}
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Minimum {minReasonLength} characters</span>
                <span>{reason.length}/500</span>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={variant}
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading ? "Processing..." : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

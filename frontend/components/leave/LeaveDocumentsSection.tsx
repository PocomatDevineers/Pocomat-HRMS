"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, FileText, FileUp, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { usePolicy } from "@/hooks/usePolicy";
import { isMockMode } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errorHelpers";
import { isWithinTravelProofWindow } from "@/lib/leaveRules";
import { CLIENT_POLICY } from "@/lib/policy";
import { leaveService } from "@/services/leaveService";
import type { SessionUser } from "@/types/auth";
import type { LeaveDocument, LeaveRequest } from "@/types/leave";

interface Props {
  request: LeaveRequest;
  currentUser: SessionUser;
  onDocumentsChanged?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function LeaveDocumentsSection({ request, currentUser, onDocumentsChanged }: Props) {
  const { policy } = usePolicy();
  const isRequester = request.requester.id === currentUser.id;
  const isAdmin = currentUser.role === "admin";
  const canViewDocuments = isRequester || isAdmin;
  const travelWindowClosed =
    request.reasonCategory === "travel" &&
    !isWithinTravelProofWindow(request, {
      businessTimezone: policy.business_timezone,
      travelProofWindowDays: policy.leave.travel_proof_window_days,
    });
  const canModifyDocuments = isRequester && request.status === "PENDING" && !travelWindowClosed;

  const [documents, setDocuments] = useState<LeaveDocument[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadDocs = useCallback(async () => {
    if (!canViewDocuments || isMockMode()) return;
    setLoading(true);
    try {
      setDocuments(await leaveService.getDocuments(request.id));
    } catch {
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  }, [canViewDocuments, request.id]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      await leaveService.uploadDocument(request.id, file);
      toast.success("Proof document uploaded");
      await loadDocs();
      onDocumentsChanged?.();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(docId: string, name: string) {
    if (!confirm(`Delete ${name}?`)) return;
    try {
      await leaveService.deleteDocument(request.id, docId);
      toast.success("Document removed");
      await loadDocs();
      onDocumentsChanged?.();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  async function handleDownload(doc: LeaveDocument) {
    try {
      await leaveService.downloadDocument(request.id, doc.id, doc.originalName);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-base">Proof Documents</CardTitle>
        <div className="flex items-center gap-2">
          <Badge variant={request.hasProof ? "default" : request.proofRequired ? "destructive" : "secondary"}>
            {request.hasProof
              ? "Proof uploaded"
              : request.proofRequired
                ? "Proof required"
                : "Optional"}
          </Badge>
          {canModifyDocuments && !isMockMode() ? (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted">
              <FileUp className="h-3.5 w-3.5" />
              {uploading ? "Uploading..." : "Upload"}
              <input
                type="file"
                accept={CLIENT_POLICY.leave.acceptedDocumentExtensions}
                className="hidden"
                disabled={uploading}
                onChange={handleUpload}
              />
            </label>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {isRequester && request.status === "PENDING" && travelWindowClosed ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
            {policy.leave.travel_proof_window_days === 0
              ? "The same-day upload window for travel proof has closed."
              : `The ${policy.leave.travel_proof_window_days}-day upload window for travel proof has closed.`}
          </p>
        ) : null}
        {!canViewDocuments ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              Document files are private to the requester and HR administrators.{" "}
              {request.hasProof ? "Supporting proof has been attached." : "No proof attached yet."}
            </span>
          </div>
        ) : loading ? (
          <p className="text-sm text-muted-foreground">Loading documents...</p>
        ) : documents.length === 0 ? (
          <p className="text-sm text-muted-foreground">No proof documents uploaded.</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border">
            {documents.map((doc) => (
              <li key={doc.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                <div className="flex min-w-0 items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="truncate font-medium">{doc.originalName}</p>
                    <p className="text-xs text-muted-foreground">{formatBytes(doc.sizeBytes)}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleDownload(doc)}
                    className="rounded border border-border p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                    title="Download"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                  {canModifyDocuments ? (
                    <button
                      type="button"
                      onClick={() => handleDelete(doc.id, doc.originalName)}
                      className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

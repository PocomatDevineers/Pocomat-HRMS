"use client"

import { useState, useEffect, useCallback } from "react"
import type { DailyReport, ReportListParams } from "@/types/dailyReport"
import { dailyReportService } from "@/services/dailyReportService"
import DailyReportsHero from "./DailyReportsHero"

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(iso: string) {
  const d = new Date(iso)
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
  const time = d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false })
  return { day: days[d.getDay()], date: `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`, time }
}

function titleFromContent(content: string) {
  return content.split("\n")[0] ?? content
}

function snippetFromContent(content: string) {
  const rest = content.split("\n").slice(1).join(" ")
  return rest.length > 42 ? rest.slice(0, 42) + "…" : rest
}

function dateRangeBounds(range: string): { dateFrom?: string; dateTo?: string } {
  if (range === "all") return {}
  const to = new Date()
  const from = new Date()
  from.setDate(from.getDate() - Number(range))
  return {
    dateFrom: from.toISOString().slice(0, 10),
    dateTo: to.toISOString().slice(0, 10),
  }
}

// ── Badge components ──────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  if (status === "submitted") return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-secondary text-primary text-xs font-semibold border border-primary/20">
      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" />
      </svg>
      Submitted
    </span>
  )
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted text-muted-foreground text-xs font-semibold">
      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
        <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
      </svg>
      Draft
    </span>
  )
}

function ReviewBadge({ status }: { status: string | null }) {
  if (status === "approved") return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-secondary text-primary text-xs font-semibold border border-primary/20">
      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path d="M20 6L9 17l-5-5" /></svg>
      Approved
    </span>
  )
  if (status === "needs_changes") return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 text-red-600 text-xs font-semibold border border-red-200">
      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path d="M18 6L6 18M6 6l12 12" /></svg>
      Needs Changes
    </span>
  )
  if (status === "pending") return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-50 text-orange-500 text-xs font-semibold border border-orange-200">
      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" />
      </svg>
      Pending
    </span>
  )
  return <span className="text-xs text-muted-foreground">—</span>
}

// ── View Modal ────────────────────────────────────────────────────────────────

function ViewReportModal({ report, onClose, onEdit }: {
  report: DailyReport; onClose: () => void; onEdit: () => void
}) {
  const { date, day, time } = formatDate(report.reportDate)
  const title = titleFromContent(report.content)
  const body = report.content.split("\n").slice(1).join("\n")

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.3)", backdropFilter: "blur(4px)" }}
      onClick={onClose}>
      <div className="bg-card rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col"
        onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between px-6 pt-6 pb-4 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" />
                <rect x="9" y="3" width="6" height="4" rx="1" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">View Report</p>
              <p className="text-xs text-muted-foreground">{day} · {date} · {time}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-muted/50 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto space-y-4">
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={report.status} />
            <ReviewBadge status={report.reviewStatus} />
            {report.project && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted text-muted-foreground text-xs font-semibold">
                {report.project.name}
              </span>
            )}
          </div>
          <div>
            <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-1">TITLE</p>
            <p className="text-base font-bold text-foreground">{title}</p>
          </div>
          {body && (
            <div>
              <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-1">WORK SUMMARY</p>
              <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{body}</p>
            </div>
          )}
          {report.latestReview && (
            <div className="p-3.5 rounded-xl bg-accent/50 border border-border">
              <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-1.5">REVIEWER COMMENT</p>
              <p className="text-xs text-foreground">{report.latestReview.comment || "No comment provided."}</p>
              <p className="text-[10px] text-muted-foreground mt-1">
                By {report.latestReview.reviewer.firstName} {report.latestReview.reviewer.lastName}
              </p>
            </div>
          )}
        </div>
        <div className="flex gap-3 px-6 py-4 border-t border-border shrink-0">
          <button onClick={onClose}
            className="flex-1 py-2.5 rounded-2xl border border-border text-sm font-semibold text-foreground hover:bg-muted/50 transition-colors">
            Close
          </button>
          {report.isEditable && (
            <button onClick={onEdit}
              className="flex-1 py-2.5 rounded-2xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 transition-colors shadow-sm">
              Edit Report
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Edit Modal ────────────────────────────────────────────────────────────────

function EditReportModal({ report, onClose, onSaved }: {
  report: DailyReport; onClose: () => void; onSaved: (updated: DailyReport) => void
}) {
  const [title, setTitle] = useState(titleFromContent(report.content))
  const [body, setBody] = useState(report.content.split("\n").slice(1).join("\n"))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError("")
    try {
      const updated = await dailyReportService.updateReport(report.id, {
        content: `${title}\n${body}`,
      })
      onSaved(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save report.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.3)", backdropFilter: "blur(4px)" }}
      onClick={onClose}>
      <div className="bg-card rounded-3xl shadow-2xl w-full max-w-lg" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">Edit Report</p>
              <p className="text-xs text-muted-foreground">{report.reportDate}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-muted/50 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          {error && <p className="text-xs text-destructive bg-destructive/10 rounded-xl px-3 py-2">{error}</p>}
          <div>
            <label className="block text-xs font-bold text-muted-foreground tracking-widest mb-1.5">TITLE</label>
            <input type="text" required value={title} onChange={e => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-secondary/40 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition" />
          </div>
          <div>
            <label className="block text-xs font-bold text-muted-foreground tracking-widest mb-1.5">WORK SUMMARY</label>
            <textarea required rows={5} value={body} onChange={e => setBody(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-secondary/40 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition resize-none" />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 rounded-2xl border border-border text-sm font-semibold text-foreground hover:bg-muted/50 transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={saving}
              className="flex-1 py-2.5 rounded-2xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 disabled:opacity-60 transition-colors shadow-sm">
              {saving ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── Delete Modal ──────────────────────────────────────────────────────────────

function DeleteConfirmModal({ report, onClose, onDeleted }: {
  report: DailyReport; onClose: () => void; onDeleted: (id: string) => void
}) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState("")

  // Backend doesn't have a DELETE endpoint yet — we just remove from local state
  async function handleDelete() {
    setDeleting(true)
    setError("")
    try {
      onDeleted(report.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete.")
      setDeleting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.3)", backdropFilter: "blur(4px)" }}
      onClick={onClose}>
      <div className="bg-card rounded-3xl shadow-2xl w-full max-w-sm" onClick={e => e.stopPropagation()}>
        <div className="px-6 pt-6 pb-5 text-center">
          <div className="w-14 h-14 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
            <svg className="w-7 h-7 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
              <path d="M10 11v6M14 11v6M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2" />
            </svg>
          </div>
          <p className="text-base font-bold text-foreground">Delete Report?</p>
          <p className="text-sm text-muted-foreground mt-2">
            Are you sure you want to delete the report for{" "}
            <span className="font-semibold text-foreground">{report.reportDate}</span>?
            This action cannot be undone.
          </p>
          {error && <p className="text-xs text-destructive mt-2">{error}</p>}
        </div>
        <div className="flex gap-3 px-6 pb-6">
          <button onClick={onClose}
            className="flex-1 py-2.5 rounded-2xl border border-border text-sm font-semibold text-foreground hover:bg-muted/50 transition-colors">
            Cancel
          </button>
          <button onClick={handleDelete} disabled={deleting}
            className="flex-1 py-2.5 rounded-2xl bg-red-500 text-white text-sm font-bold hover:bg-red-600 disabled:opacity-60 transition-colors shadow-sm">
            {deleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── New Report Modal ──────────────────────────────────────────────────────────

function NewReportModal({ onClose, onCreated }: {
  onClose: () => void; onCreated: (report: DailyReport) => void
}) {
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    title: "",
    body: "",
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError("")
    try {
      const created = await dailyReportService.createReport({
        reportDate: form.date,
        content: `${form.title}\n${form.body}`,
        status: "submitted",
      })
      onCreated(created)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit report.")
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.3)", backdropFilter: "blur(4px)" }}
      onClick={onClose}>
      <div className="bg-card rounded-3xl shadow-2xl w-full max-w-lg" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M12 5v14M5 12h14" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">New Daily Report</p>
              <p className="text-xs text-muted-foreground">Document your work for today</p>
            </div>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-muted/50 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          {error && <p className="text-xs text-destructive bg-destructive/10 rounded-xl px-3 py-2">{error}</p>}
          <div>
            <label className="block text-xs font-bold text-muted-foreground tracking-widest mb-1.5">REPORT DATE</label>
            <input type="date" value={form.date}
              onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-secondary/40 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition" />
          </div>
          <div>
            <label className="block text-xs font-bold text-muted-foreground tracking-widest mb-1.5">TITLE</label>
            <input type="text" required value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Bug Fixes & Code Review"
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-secondary/40 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition" />
          </div>
          <div>
            <label className="block text-xs font-bold text-muted-foreground tracking-widest mb-1.5">WORK SUMMARY</label>
            <textarea required rows={4} value={form.body}
              onChange={e => setForm(f => ({ ...f, body: e.target.value }))}
              placeholder="Describe what you worked on today…"
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-secondary/40 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition resize-none" />
          </div>
          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 rounded-2xl border border-border text-sm font-semibold text-foreground hover:bg-muted/50 transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={saving}
              className="flex-1 py-2.5 rounded-2xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 disabled:opacity-60 transition-colors shadow-sm">
              {saving ? "Submitting…" : "Submit Report"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

const PER_PAGE = 10

export default function DailyReportsClient() {
  const [reports, setReports] = useState<DailyReport[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [dateRange, setDateRange] = useState("30")
  const [showDateDropdown, setShowDateDropdown] = useState(false)
  const [page, setPage] = useState(1)

  const [showNewModal, setShowNewModal] = useState(false)
  const [viewReport, setViewReport] = useState<DailyReport | null>(null)
  const [editReport, setEditReport] = useState<DailyReport | null>(null)
  const [deleteReport, setDeleteReport] = useState<DailyReport | null>(null)

  const fetchReports = useCallback(async (p: number, reset = false) => {
    setLoading(true)
    setError("")
    try {
      const bounds = dateRangeBounds(dateRange)
      const params: ReportListParams = {
        page: p,
        pageSize: PER_PAGE,
        status: statusFilter as ReportListParams["status"] || undefined,
        ...bounds,
        ordering: "-report_date",
      }
      const result = await dailyReportService.getMyReports(params)
      setReports(reset ? result.results : result.results)
      setTotalCount(result.count)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load reports.")
    } finally {
      setLoading(false)
    }
  }, [dateRange, statusFilter])

  useEffect(() => {
    setPage(1)
    fetchReports(1, true)
  }, [fetchReports])

  // Client-side search filter (search is not sent to backend for simplicity)
  const filtered = query.trim()
    ? reports.filter(r => {
        const q = query.trim().toLowerCase()
        return titleFromContent(r.content).toLowerCase().includes(q) ||
          r.content.toLowerCase().includes(q)
      })
    : reports

  const totalPages = Math.max(1, Math.ceil(totalCount / PER_PAGE))

  // Stats
  const submittedCount = reports.filter(r => r.status === "submitted").length
  const submittedPct = reports.length ? Math.round((submittedCount / reports.length) * 100) : 0

  function handleCreated(report: DailyReport) {
    setReports(prev => [report, ...prev])
    setTotalCount(prev => prev + 1)
    setShowNewModal(false)
  }

  function handleSaved(updated: DailyReport) {
    setReports(prev => prev.map(r => r.id === updated.id ? updated : r))
    setEditReport(null)
  }

  function handleDeleted(id: string) {
    setReports(prev => prev.filter(r => r.id !== id))
    setTotalCount(prev => Math.max(0, prev - 1))
    setDeleteReport(null)
  }

  function handlePageChange(p: number) {
    setPage(p)
    fetchReports(p)
  }

  return (
    <div className="space-y-6 w-full">

      {/* ── Hero ── */}
      <DailyReportsHero onNewReport={() => setShowNewModal(true)} />

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-blue-100 flex items-center justify-center shrink-0">
            <svg className="w-6 h-6 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" />
              <rect x="9" y="3" width="6" height="4" rx="1" />
            </svg>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Total Reports</p>
            <p className="text-2xl font-extrabold text-foreground leading-tight">{totalCount}</p>
            <p className="text-xs font-medium text-primary mt-0.5">+1 this month</p>
          </div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3 shadow-sm">
          <div className="w-11 h-11 rounded-full bg-secondary flex items-center justify-center shrink-0">
            <svg className="w-6 h-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path d="M20 6L9 17l-5-5" />
            </svg>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Submitted</p>
            <p className="text-2xl font-extrabold text-foreground leading-tight">{submittedCount}</p>
            <p className="text-xs font-medium text-primary mt-0.5">{submittedPct}% of total</p>
          </div>
        </div>
      </div>

      {/* ── Table card ── */}
      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden w-full">

        {/* Card header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center shrink-0">
              <svg className="w-5 h-5 text-primary-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" />
                <rect x="9" y="3" width="6" height="4" rx="1" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">My Reports</p>
              <p className="text-xs text-muted-foreground">View and manage your submitted reports</p>
            </div>
          </div>
          <div className="relative">
            <button onClick={() => setShowDateDropdown(o => !o)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-border text-xs font-medium text-muted-foreground bg-muted/30 hover:bg-muted/60 transition-colors">
              {dateRange === "all" ? "All Time" : `Last ${dateRange} Days`}
              <svg className={`w-3 h-3 transition-transform ${showDateDropdown ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
            {showDateDropdown && (
              <div className="absolute right-0 top-full mt-1 w-36 bg-card border border-border rounded-xl shadow-lg z-20 overflow-hidden">
                {[{ label: "Last 7 Days", value: "7" }, { label: "Last 30 Days", value: "30" },
                  { label: "Last 90 Days", value: "90" }, { label: "All Time", value: "all" }].map(opt => (
                  <button key={opt.value}
                    onClick={() => { setDateRange(opt.value); setShowDateDropdown(false); setPage(1) }}
                    className={`w-full text-left px-4 py-2.5 text-xs transition-colors ${dateRange === opt.value ? "bg-secondary text-primary font-semibold" : "text-foreground hover:bg-secondary/50"}`}>
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="flex gap-2 px-5 py-3 border-b border-border">
          <div className="relative flex-1">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
            </svg>
            <input type="text" placeholder="Search reports..." value={query}
              onChange={e => { setQuery(e.target.value); setPage(1) }}
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-border bg-background text-xs text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition" />
          </div>
          <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1) }}
            className="px-3 py-2 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition">
            <option value="">All Status</option>
            <option value="submitted">Submitted</option>
            <option value="draft">Draft</option>
          </select>
          <button onClick={() => { setQuery(""); setStatusFilter(""); setDateRange("30"); setPage(1) }}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-border text-xs font-medium text-muted-foreground hover:bg-muted/50 transition-colors whitespace-nowrap">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M1 4v6h6M23 20v-6h-6" /><path d="M20.49 9A9 9 0 005.64 5.64L1 10M23 14l-4.64 4.36A9 9 0 013.51 15" />
            </svg>
            Reset
          </button>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead>
              <tr className="border-b border-border bg-muted/20">
                <th className="text-left px-4 py-3 text-xs font-bold text-muted-foreground w-8">#</th>
                <th className="text-left px-4 py-3 text-xs font-bold text-muted-foreground w-36">Date</th>
                <th className="text-left px-4 py-3 text-xs font-bold text-muted-foreground">Title</th>
                <th className="text-left px-4 py-3 text-xs font-bold text-muted-foreground">Status</th>
                <th className="text-left px-4 py-3 text-xs font-bold text-muted-foreground">Review Status</th>
                <th className="text-left px-4 py-3 text-xs font-bold text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-14 text-center">
                    <div className="flex flex-col items-center gap-2 text-muted-foreground">
                      <svg className="w-6 h-6 animate-spin text-primary" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth={4} />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                      </svg>
                      <p className="text-sm">Loading reports…</p>
                    </div>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-destructive">{error}</td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-14 text-center">
                    <div className="flex flex-col items-center gap-2 text-muted-foreground">
                      <svg className="w-9 h-9 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" />
                        <rect x="9" y="3" width="6" height="4" rx="1" />
                      </svg>
                      <p className="text-sm">No reports found.</p>
                    </div>
                  </td>
                </tr>
              ) : filtered.map((r, i) => {
                const { day, date, time } = formatDate(r.reportDate)
                const title = titleFromContent(r.content)
                const snippet = snippetFromContent(r.content)
                return (
                  <tr key={r.id} className="hover:bg-muted/20 transition-colors group">
                    <td className="px-4 py-3.5 text-xs text-muted-foreground font-medium">
                      {(page - 1) * PER_PAGE + i + 1}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-xs font-semibold text-foreground">{date}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">{day} · {time}</p>
                    </td>
                    <td className="px-4 py-3.5 max-w-[220px]">
                      <p className="text-xs font-semibold text-foreground truncate">{title}</p>
                      {snippet && <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{snippet}</p>}
                    </td>
                    <td className="px-4 py-3.5"><StatusBadge status={r.status} /></td>
                    <td className="px-4 py-3.5"><ReviewBadge status={r.reviewStatus} /></td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1">
                        <button title="View" onClick={() => setViewReport(r)}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors">
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
                          </svg>
                        </button>
                        {r.isEditable && (
                          <button title="Edit" onClick={() => setEditReport(r)}
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-amber-600 hover:bg-amber-50 transition-colors">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                              <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                            </svg>
                          </button>
                        )}
                        <button title="Delete" onClick={() => setDeleteReport(r)}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 transition-colors">
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
                            <path d="M10 11v6M14 11v6M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 py-3.5 border-t border-border bg-muted/10">
          <p className="text-xs text-muted-foreground">
            Showing {totalCount === 0 ? 0 : (page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, totalCount)} of {totalCount} reports
          </p>
          <div className="flex items-center gap-1">
            <button onClick={() => handlePageChange(Math.max(1, page - 1))} disabled={page === 1}
              className="p-1.5 rounded-lg border border-border text-muted-foreground hover:bg-muted/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M15 18l-6-6 6-6" /></svg>
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).slice(
              Math.max(0, page - 3), Math.min(totalPages, page + 2)
            ).map(n => (
              <button key={n} onClick={() => handlePageChange(n)}
                className={`w-8 h-8 rounded-lg text-xs font-semibold transition-colors ${n === page ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:bg-muted/50"}`}>
                {n}
              </button>
            ))}
            <button onClick={() => handlePageChange(Math.min(totalPages, page + 1))} disabled={page === totalPages}
              className="p-1.5 rounded-lg border border-border text-muted-foreground hover:bg-muted/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M9 18l6-6-6-6" /></svg>
            </button>
          </div>
        </div>
      </div>

      {/* ── Modals ── */}
      {showNewModal && (
        <NewReportModal onClose={() => setShowNewModal(false)} onCreated={handleCreated} />
      )}
      {viewReport && (
        <ViewReportModal
          report={viewReport}
          onClose={() => setViewReport(null)}
          onEdit={() => { setEditReport(viewReport); setViewReport(null) }}
        />
      )}
      {editReport && (
        <EditReportModal
          report={editReport}
          onClose={() => setEditReport(null)}
          onSaved={handleSaved}
        />
      )}
      {deleteReport && (
        <DeleteConfirmModal
          report={deleteReport}
          onClose={() => setDeleteReport(null)}
          onDeleted={handleDeleted}
        />
      )}
    </div>
  )
}

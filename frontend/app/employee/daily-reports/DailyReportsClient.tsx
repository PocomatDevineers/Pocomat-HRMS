"use client"

import { useState, useEffect } from "react"
import type { DailyReport, ComputedReviewStatus } from "@/types/report"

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
  const lines = content.split("\n")
  return lines.slice(1).join(" ").slice(0, 40) + (lines.slice(1).join(" ").length > 40 ? "..." : "")
}

// ── Badge components ──────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  if (status === "submitted") return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-secondary text-primary text-xs font-semibold border border-primary/20">
      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
      Submitted
    </span>
  )
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted text-muted-foreground text-xs font-semibold">
      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
      Draft
    </span>
  )
}

function ReviewBadge({ status }: { status: ComputedReviewStatus }) {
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
      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>
      Pending
    </span>
  )
  return <span className="text-xs text-muted-foreground">—</span>
}

// ── View Report Modal ─────────────────────────────────────────────────────────

function ViewReportModal({ report, onClose, onEdit }: {
  report: DailyReport
  onClose: () => void
  onEdit: () => void
}) {
  const { date, day, time } = formatDate(report.report_date)
  const title = titleFromContent(report.content)
  const body = report.content.split("\n").slice(1).join("\n")

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.3)", backdropFilter: "blur(4px)" }}
      onClick={onClose}>
      <div className="bg-card rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-start justify-between px-6 pt-6 pb-4 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" /><rect x="9" y="3" width="6" height="4" rx="1" /></svg>
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">View Report</p>
              <p className="text-xs text-muted-foreground">{day} · {date} · {time}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-muted/50 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 overflow-y-auto space-y-4">
          {/* Badges */}
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={report.status} />
            <ReviewBadge status={report.review_status} />
            {report.project && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted text-muted-foreground text-xs font-semibold">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>
                {report.project.name}
              </span>
            )}
          </div>

          {/* Title */}
          <div>
            <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-1">TITLE</p>
            <p className="text-base font-bold text-foreground">{title}</p>
          </div>

          {/* Content */}
          {body && (
            <div>
              <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-1">WORK SUMMARY</p>
              <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{body}</p>
            </div>
          )}

          {/* Latest review */}
          {report.latest_review && (
            <div className="p-3.5 rounded-xl bg-accent/50 border border-border">
              <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-1.5">REVIEWER COMMENT</p>
              <p className="text-xs text-foreground">{report.latest_review.comment || "No comment provided."}</p>
              <p className="text-[10px] text-muted-foreground mt-1">
                By {report.latest_review.reviewer.first_name} {report.latest_review.reviewer.last_name}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 px-6 py-4 border-t border-border shrink-0">
          <button onClick={onClose}
            className="flex-1 py-2.5 rounded-2xl border border-border text-sm font-semibold text-foreground hover:bg-muted/50 transition-colors">
            Close
          </button>
          {report.status === "draft" && (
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

// ── Edit Report Modal ─────────────────────────────────────────────────────────

function EditReportModal({ report, onClose, onSave }: {
  report: DailyReport
  onClose: () => void
  onSave: (id: string, title: string, body: string) => void
}) {
  const [title, setTitle] = useState(titleFromContent(report.content))
  const [body, setBody] = useState(report.content.split("\n").slice(1).join("\n"))
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    await new Promise((r) => setTimeout(r, 500))
    // TODO: call updateReport(token, report.id, { content: `${title}\n${body}` })
    onSave(report.id, title, body)
    setSaving(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.3)", backdropFilter: "blur(4px)" }}
      onClick={onClose}>
      <div className="bg-card rounded-3xl shadow-2xl w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">Edit Report</p>
              <p className="text-xs text-muted-foreground">{report.report_date}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-muted/50 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-muted-foreground tracking-widest mb-1.5">TITLE</label>
            <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-secondary/40 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition" />
          </div>
          <div>
            <label className="block text-xs font-bold text-muted-foreground tracking-widest mb-1.5">WORK SUMMARY</label>
            <textarea required rows={5} value={body} onChange={(e) => setBody(e.target.value)}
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

// ── Delete Confirm Modal ──────────────────────────────────────────────────────

function DeleteConfirmModal({ report, onClose, onConfirm }: {
  report: DailyReport
  onClose: () => void
  onConfirm: () => void
}) {
  const [deleting, setDeleting] = useState(false)

  async function handleDelete() {
    setDeleting(true)
    await new Promise((r) => setTimeout(r, 400))
    // TODO: call deleteReport(token, report.id) when backend supports it
    onConfirm()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.3)", backdropFilter: "blur(4px)" }}
      onClick={onClose}>
      <div className="bg-card rounded-3xl shadow-2xl w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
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
            Are you sure you want to delete the report for <span className="font-semibold text-foreground">{report.report_date}</span>? This action cannot be undone.
          </p>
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

function NewReportModal({ onClose, onSubmit }: {
  onClose: () => void
  onSubmit: (data: { date: string; title: string; content: string }) => void
}) {
  const [form, setForm] = useState(() => ({
    date: new Date().toISOString().slice(0, 10),
    title: "",
    content: "",
  }))
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    await new Promise((r) => setTimeout(r, 600)) // simulate API
    onSubmit(form)
    setSaving(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.3)", backdropFilter: "blur(4px)" }}
      onClick={onClose}>
      <div className="bg-card rounded-3xl shadow-2xl w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
              <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M12 5v14M5 12h14" /></svg>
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
          <div>
            <label className="block text-xs font-bold text-muted-foreground tracking-widest mb-1.5">REPORT DATE</label>
            <input type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-secondary/40 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition" />
          </div>
          <div>
            <label className="block text-xs font-bold text-muted-foreground tracking-widest mb-1.5">TITLE</label>
            <input type="text" required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Bug Fixes & Code Review"
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-secondary/40 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition" />
          </div>
          <div>
            <label className="block text-xs font-bold text-muted-foreground tracking-widest mb-1.5">WORK SUMMARY</label>
            <textarea required rows={4} value={form.content} onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
              placeholder="Describe what you worked on today..."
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

import DailyReportsHero from "./DailyReportsHero"

// ── Main component ────────────────────────────────────────────────────────────

export default function DailyReportsClient({ reports: initial }: { reports: DailyReport[] }) {
  const [reports, setReports] = useState(initial)
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [dateRange, setDateRange] = useState("30")  // days: "7" | "30" | "90" | "all"
  const [showDateDropdown, setShowDateDropdown] = useState(false)
  // Populated on client only — avoids prerender instability (new Date() rule)
  const [today, setToday] = useState<Date | null>(null)
  useEffect(() => { setToday(new Date()) }, [])
  const [showModal, setShowModal] = useState(false)
  const [page, setPage] = useState(1)
  const PER_PAGE = 10

  // Modal state
  const [viewReport, setViewReport] = useState<DailyReport | null>(null)
  const [editReport, setEditReport] = useState<DailyReport | null>(null)
  const [deleteReport, setDeleteReport] = useState<DailyReport | null>(null)

  // Stats
  const total = reports.length
  const submitted = reports.filter((r) => r.status === "submitted").length
  const pending = reports.filter((r) => r.review_status === "pending").length
  const rejected = reports.filter((r) => r.review_status === "needs_changes").length

  // Filter
  const filtered = reports.filter((r) => {
    const q = query.trim().toLowerCase()
    const matchQ = !q || titleFromContent(r.content).toLowerCase().includes(q) || r.content.toLowerCase().includes(q)
    const matchS = statusFilter === "all" ||
      (statusFilter === "submitted" && r.status === "submitted") ||
      (statusFilter === "draft" && r.status === "draft") ||
      (statusFilter === "approved" && r.review_status === "approved") ||
      (statusFilter === "pending" && r.review_status === "pending") ||
      (statusFilter === "needs_changes" && r.review_status === "needs_changes")

    let matchD = true
    if (dateRange !== "all" && today !== null) {
      const cutoff = new Date(today)
      cutoff.setDate(cutoff.getDate() - Number(dateRange))
      matchD = new Date(r.report_date) >= cutoff
    }

    return matchQ && matchS && matchD
  })

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE))
  const paginated = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE)

  function handleNewReport(data: { date: string; title: string; content: string }) {
    const newReport: DailyReport = {
      id: `new-${Date.now()}`,
      author: { id: "1", email: "sneha.gurung@pocomat.com", employee_id: "EMP0001", role: "employee", first_name: "Sneha", last_name: "Gurung" },
      report_date: data.date,
      content: `${data.title}\n${data.content}`,
      project: null,
      status: "submitted",
      submitted_at: new Date().toISOString(),
      review_status: "pending",
      review_mandatory: true,
      latest_review: null,
      reviews: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    setReports((prev) => [newReport, ...prev])
    setShowModal(false)
  }

  function handleSaveEdit(id: string, title: string, body: string) {
    setReports((prev) => prev.map((r) =>
      r.id === id ? { ...r, content: `${title}\n${body}`, updated_at: new Date().toISOString() } : r
    ))
    setEditReport(null)
  }

  function handleDelete(id: string) {
    setReports((prev) => prev.filter((r) => r.id !== id))
    setDeleteReport(null)
  }
  const stats = [
    {
      label: "Total Reports", value: total, sub: "+1 this month",
      subColor: "text-primary",
      icon: (
        <div className="w-11 h-11 rounded-xl bg-blue-100 flex items-center justify-center">
          <svg className="w-6 h-6 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" /><rect x="9" y="3" width="6" height="4" rx="1" /></svg>
        </div>
      ),
    },
    {
      label: "Submitted", value: submitted, sub: `${total ? Math.round((submitted / total) * 100) : 0}% of total`,
      subColor: "text-primary",
      icon: (
        <div className="w-11 h-11 rounded-full bg-secondary flex items-center justify-center">
          <svg className="w-6 h-6 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path d="M20 6L9 17l-5-5" /></svg>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">

      {/* ── Hero banner ──────────────────────────────────── */}
      <DailyReportsHero onNewReport={() => setShowModal(true)} />

      {/* ── Stats ────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3 shadow-sm hover:shadow-md transition-shadow">
            <div className="shrink-0">{s.icon}</div>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <p className="text-2xl font-extrabold text-foreground leading-tight">{s.value}</p>
              <p className={`text-xs font-medium ${s.subColor} mt-0.5`}>{s.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Main area ────────────────────────────────────── */}
      <div className="w-full">

        {/* ── Reports table ───────────────────────────────── */}
        <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
          {/* Table header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 py-4 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center shrink-0">
                <svg className="w-5 h-5 text-primary-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" /><rect x="9" y="3" width="6" height="4" rx="1" /></svg>
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">My Reports</p>
                <p className="text-xs text-muted-foreground">View and manage your submitted reports</p>
              </div>
            </div>
            <div className="relative">
              <button
                onClick={() => setShowDateDropdown((o) => !o)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-border text-xs font-medium text-muted-foreground bg-muted/30 hover:bg-muted/60 transition-colors"
              >
                {dateRange === "all" ? "All Time" : `Last ${dateRange} Days`}
                <svg className={`w-3 h-3 transition-transform ${showDateDropdown ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M6 9l6 6 6-6" /></svg>
              </button>
              {showDateDropdown && (
                <div className="absolute right-0 top-full mt-1 w-36 bg-card border border-border rounded-xl shadow-lg z-20 overflow-hidden">
                  {[
                    { label: "Last 7 Days",  value: "7" },
                    { label: "Last 30 Days", value: "30" },
                    { label: "Last 90 Days", value: "90" },
                    { label: "All Time",     value: "all" },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => { setDateRange(opt.value); setShowDateDropdown(false); setPage(1) }}
                      className={`w-full text-left px-4 py-2.5 text-xs transition-colors ${
                        dateRange === opt.value
                          ? "bg-secondary text-primary font-semibold"
                          : "text-foreground hover:bg-secondary/50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Filters + Table in one scroll container so they stay aligned */}
          <div className="overflow-x-auto">
            <div className="flex gap-2 px-5 py-3 border-b border-border min-w-[640px]">
              <div className="relative flex-1">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></svg>
                <input type="text" placeholder="Search reports..." value={query} onChange={(e) => { setQuery(e.target.value); setPage(1) }}
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-border bg-background text-xs text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition" />
              </div>
              <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
                className="px-3 py-2 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition">
                <option value="all">All Status</option>
                <option value="submitted">Submitted</option>
                <option value="draft">Draft</option>
                <option value="approved">Approved</option>
                <option value="pending">Pending Review</option>
              </select>
              <button onClick={() => { setQuery(""); setStatusFilter("all"); setDateRange("30"); setPage(1) }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-border text-xs font-medium text-muted-foreground hover:bg-muted/50 transition-colors whitespace-nowrap">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M1 4v6h6M23 20v-6h-6" /><path d="M20.49 9A9 9 0 005.64 5.64L1 10M23 14l-4.64 4.36A9 9 0 013.51 15" /></svg>
                Reset
              </button>
            </div>

            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr className="border-b border-border bg-muted/20">
                  <th className="text-left px-4 py-3 text-xs font-bold text-muted-foreground w-8">#</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-muted-foreground w-32">Date</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-muted-foreground">Title</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-muted-foreground">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-muted-foreground">Review Status</th>
                  <th className="text-left px-4 py-3 text-xs font-bold text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {paginated.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-14 text-center">
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <svg className="w-9 h-9 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" /><rect x="9" y="3" width="6" height="4" rx="1" /></svg>
                        <p className="text-sm">No reports found.</p>
                      </div>
                    </td>
                  </tr>
                ) : paginated.map((r, i) => {
                  const { day, date, time } = formatDate(r.report_date)
                  const title = titleFromContent(r.content)
                  const snippet = snippetFromContent(r.content)
                  return (
                    <tr key={r.id} className="hover:bg-muted/20 transition-colors group">
                      <td className="px-4 py-3.5 text-xs text-muted-foreground font-medium">{(page - 1) * PER_PAGE + i + 1}</td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-semibold text-foreground">{date}</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">{day} · {time}</p>
                      </td>
                      <td className="px-4 py-3.5 max-w-[220px]">
                        <p className="text-xs font-semibold text-foreground truncate">{title}</p>
                        {snippet && <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{snippet}</p>}
                      </td>
                      <td className="px-4 py-3.5"><StatusBadge status={r.status} /></td>
                      <td className="px-4 py-3.5"><ReviewBadge status={r.review_status} /></td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1">
                          <button title="View" onClick={() => setViewReport(r)}
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                          </button>
                          <button title="Edit" onClick={() => setEditReport(r)}
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-amber-600 hover:bg-amber-50 transition-colors">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                          </button>
                          <button title="Delete" onClick={() => setDeleteReport(r)}
                            className="p-1.5 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-red-50 transition-colors">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" /><path d="M10 11v6M14 11v6M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2" /></svg>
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
              Showing {filtered.length === 0 ? 0 : (page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, filtered.length)} of {filtered.length} reports
            </p>
            <div className="flex items-center gap-1">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
                className="p-1.5 rounded-lg border border-border text-muted-foreground hover:bg-muted/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M15 18l-6-6 6-6" /></svg>
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                <button key={n} onClick={() => setPage(n)}
                  className={`w-8 h-8 rounded-lg text-xs font-semibold transition-colors ${n === page ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:bg-muted/50"}`}>
                  {n}
                </button>
              ))}
              <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                className="p-1.5 rounded-lg border border-border text-muted-foreground hover:bg-muted/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M9 18l6-6-6-6" /></svg>
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* ── New Report Modal ──────────────────────────────── */}
      {showModal && (
        <NewReportModal onClose={() => setShowModal(false)} onSubmit={handleNewReport} />
      )}

      {/* ── View Report Modal ─────────────────────────────── */}
      {viewReport && (
        <ViewReportModal
          report={viewReport}
          onClose={() => setViewReport(null)}
          onEdit={() => { setEditReport(viewReport); setViewReport(null) }}
        />
      )}

      {/* ── Edit Report Modal ─────────────────────────────── */}
      {editReport && (
        <EditReportModal
          report={editReport}
          onClose={() => setEditReport(null)}
          onSave={handleSaveEdit}
        />
      )}

      {/* ── Delete Confirm Modal ──────────────────────────── */}
      {deleteReport && (
        <DeleteConfirmModal
          report={deleteReport}
          onClose={() => setDeleteReport(null)}
          onConfirm={() => handleDelete(deleteReport.id)}
        />
      )}
    </div>
  )
}

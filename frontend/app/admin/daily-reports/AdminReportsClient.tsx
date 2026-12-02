"use client"

import { useState, useEffect } from "react"
import type { DailyReport, ComputedReviewStatus } from "@/types/report"
import { mockAdminReports, EMPLOYEE_DEPARTMENTS } from "@/mocks/adminReportMockApi"

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtDateTime(iso: string) {
  const d = new Date(iso)
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
  const time = d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false })
  return { date: `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`, time }
}

function titleFromContent(c: string) { return c.split("\n")[0] ?? c }
function bodyFromContent(c: string)  { return c.split("\n").slice(1).join("\n") }

function avatarBg(s: string) {
  const cols = ["bg-primary","bg-emerald-500","bg-teal-600","bg-orange-500","bg-purple-500","bg-pink-500","bg-blue-500"]
  let h = 0; for (const c of s) h = c.charCodeAt(0) + ((h << 5) - h)
  return cols[Math.abs(h) % cols.length]
}
function initials(a: string, b: string) { return `${a[0]??''}${b[0]??''}`.toUpperCase() }

// ── Badges ────────────────────────────────────────────────────────────────────

function ReviewBadge({ status }: { status: ComputedReviewStatus }) {
  if (status === "approved") return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary text-primary text-xs font-semibold border border-primary/20">
      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path d="M20 6L9 17l-5-5"/></svg>
      Approved
    </span>
  )
  if (status === "needs_changes") return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 text-red-600 text-xs font-semibold border border-red-200">
      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path d="M18 6L6 18M6 6l12 12"/></svg>
      Changes
    </span>
  )
  if (status === "pending") return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-50 text-orange-500 text-xs font-semibold border border-orange-200">
      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
      Pending
    </span>
  )
  return <span className="text-xs text-muted-foreground">—</span>
}

function DeptBadge({ empId }: { empId: string }) {
  const dept = EMPLOYEE_DEPARTMENTS[empId]
  if (!dept) return <span className="text-xs text-muted-foreground">—</span>
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold border ${dept.color}`}>
      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
      </svg>
      {dept.name}
    </span>
  )
}

// ── Report Detail Side Panel ──────────────────────────────────────────────────

function ReportDetailPanel({ report, onClose, onReview }: {
  report: DailyReport
  onClose: () => void
  onReview: (id: string, status: "approved" | "needs_changes", comment: string) => void
}) {
  const [mode, setMode] = useState<"view" | "requestChanges">("view")
  const [comment, setComment] = useState("")
  const [submitting, setSubmitting] = useState(false)

  const title      = titleFromContent(report.content)
  const body       = bodyFromContent(report.content)
  const { date, time } = fmtDateTime(report.report_date)
  const submittedAt = report.submitted_at ? fmtDateTime(report.submitted_at) : null
  const isReviewable = report.status === "submitted" && report.review_status !== "approved"

  async function handleApprove() {
    setSubmitting(true)
    await new Promise(r => setTimeout(r, 400))
    onReview(report.id, "approved", "")
    setSubmitting(false)
  }

  async function handleRequestChanges(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    await new Promise(r => setTimeout(r, 400))
    onReview(report.id, "needs_changes", comment)
    setSubmitting(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/20 backdrop-blur-[2px]" />
      <div className="relative w-full max-w-sm h-full bg-card shadow-2xl flex flex-col border-l border-border" onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-start justify-between px-5 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center shrink-0">
              <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/>
                <rect x="9" y="3" width="6" height="4" rx="1"/>
              </svg>
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">Report Detail</p>
              <p className="text-xs text-muted-foreground">{date} · {time}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Employee row */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-full ${avatarBg(report.author.first_name)} flex items-center justify-center text-white text-sm font-bold shrink-0`}>
                {initials(report.author.first_name, report.author.last_name)}
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">{report.author.first_name} {report.author.last_name}</p>
                <p className="text-xs text-muted-foreground">{report.author.employee_id}</p>
              </div>
            </div>
            <DeptBadge empId={report.author.employee_id} />
          </div>

          {/* Status row */}
          <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-border">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary text-primary text-xs font-semibold border border-primary/20">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path d="M20 6L9 17l-5-5"/></svg>
              Submitted
            </span>
            {report.project && (
              <>
                <span className="text-muted-foreground text-xs">—</span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted text-muted-foreground text-xs font-semibold">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
                  {report.project.name}
                </span>
              </>
            )}
            {submittedAt && (
              <span className="text-xs text-muted-foreground">Submitted {submittedAt.date} at {submittedAt.time}</span>
            )}
          </div>

          {/* Title */}
          <div>
            <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-2">REPORT TITLE</p>
            <p className="text-sm font-bold text-foreground leading-snug">{title}</p>
          </div>

          {/* Work summary */}
          {body && (
            <div>
              <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-2">WORK SUMMARY</p>
              <div className="p-3.5 rounded-xl bg-secondary/40 border border-primary/10">
                <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{body}</p>
              </div>
            </div>
          )}

          {/* Previous review */}
          {report.latest_review && (
            <div>
              <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-2">REVIEW</p>
              <div className={`p-3.5 rounded-xl border ${report.latest_review.status === "approved" ? "bg-secondary/40 border-primary/20" : "bg-red-50 border-red-200"}`}>
                <div className="flex items-center gap-2 mb-1.5">
                  <ReviewBadge status={report.latest_review.status} />
                  <span className="text-xs text-muted-foreground">by {report.latest_review.reviewer.first_name} {report.latest_review.reviewer.last_name}</span>
                </div>
                {report.latest_review.comment && <p className="text-xs text-foreground">{report.latest_review.comment}</p>}
              </div>
            </div>
          )}

          {/* Request changes form */}
          {mode === "requestChanges" && (
            <form onSubmit={handleRequestChanges} className="space-y-3 pt-2 border-t border-border">
              <p className="text-xs font-bold text-foreground">Feedback for employee</p>
              <textarea rows={3} required value={comment} onChange={e => setComment(e.target.value)}
                placeholder="Explain what needs to be changed…"
                className="w-full px-3 py-2.5 rounded-xl border border-border bg-secondary/40 text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition resize-none"/>
              <div className="flex gap-2">
                <button type="button" onClick={() => setMode("view")}
                  className="flex-1 py-2 rounded-xl border border-border text-xs font-semibold text-foreground hover:bg-muted/50 transition-colors">Cancel</button>
                <button type="submit" disabled={submitting}
                  className="flex-1 py-2 rounded-xl bg-red-500 text-white text-xs font-bold hover:bg-red-600 disabled:opacity-60 transition-colors">
                  {submitting ? "Sending…" : "Send Feedback"}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Footer — Approve / Request Changes */}
        {isReviewable && mode === "view" && (
          <div className="shrink-0 px-5 py-4 border-t border-border flex gap-3">
            <button onClick={() => setMode("requestChanges")}
              className="flex-1 py-2.5 rounded-full border border-red-300 text-red-600 text-sm font-semibold hover:bg-red-50 transition-colors">
              Request Changes
            </button>
            <button onClick={handleApprove} disabled={submitting}
              className="flex-1 py-2.5 rounded-full bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 disabled:opacity-60 transition-colors shadow-sm">
              {submitting ? "Approving…" : "Approve"}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Calendar View — matches design exactly ───────────────────────────────────

function CalendarView({ reports }: { reports: DailyReport[] }) {
  const now = new Date()
  const [viewYear,  setViewYear]  = useState(now.getFullYear())
  const [viewMonth, setViewMonth] = useState(now.getMonth())
  const [selectedDay, setSelectedDay] = useState<number | null>(null)

  const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"]

  const firstDay    = new Date(viewYear, viewMonth, 1).getDay()
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()

  // Map date → reports
  const byDate: Record<string, DailyReport[]> = {}
  reports.forEach(r => {
    if (!byDate[r.report_date]) byDate[r.report_date] = []
    byDate[r.report_date].push(r)
  })

  const daysWithSubmissions = Object.keys(byDate).filter(k => {
    const d = new Date(k)
    return d.getFullYear() === viewYear && d.getMonth() === viewMonth
  }).length

  const maxCount = Math.max(1, ...Object.values(byDate).map(a => a.length))

  function cellKey(d: number) {
    return `${viewYear}-${String(viewMonth+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`
  }

  function intensityClass(count: number) {
    if (count === 0) return "bg-transparent"
    const r = count / maxCount
    if (r <= 0.25) return "bg-secondary/60 border border-primary/15"
    if (r <= 0.5)  return "bg-secondary border border-primary/25"
    if (r <= 0.75) return "bg-primary/40 border border-primary/40"
    return "bg-primary/80 border border-primary"
  }

  function textClass(count: number) {
    const r = count / maxCount
    if (r > 0.6) return "text-white"
    if (count > 0) return "text-primary font-semibold"
    return "text-foreground"
  }

  function prevMonth() {
    if (viewMonth === 0) { setViewYear(y => y-1); setViewMonth(11) }
    else setViewMonth(m => m-1)
    setSelectedDay(null)
  }
  function nextMonth() {
    if (viewMonth === 11) { setViewYear(y => y+1); setViewMonth(0) }
    else setViewMonth(m => m+1)
    setSelectedDay(null)
  }

  // Pad to full weeks
  const cells: (number | null)[] = []
  for (let i = 0; i < firstDay; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(d)
  while (cells.length % 7 !== 0) cells.push(null)

  // Panel
  const todayKey = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`
  const panelKey  = selectedDay ? cellKey(selectedDay) : todayKey
  const panelDate = selectedDay
    ? `${monthNames[viewMonth]} ${selectedDay}`
    : `${monthNames[now.getMonth()]} ${now.getDate()}`
  const panelLabel  = selectedDay ? panelDate : `Today — ${panelDate}`
  const panelReports = byDate[panelKey] ?? []

  return (
    <div className="flex flex-col lg:flex-row gap-6 p-5">

      {/* ── Calendar grid ── */}
      <div className="flex-1 min-w-0">
        {/* Month nav */}
        <div className="flex items-center justify-between mb-5">
          <button onClick={prevMonth}
            className="w-7 h-7 rounded-full border border-border flex items-center justify-center text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <div className="text-center">
            <p className="text-base font-bold text-foreground">{monthNames[viewMonth]} {viewYear}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{daysWithSubmissions} day{daysWithSubmissions !== 1 ? "s" : ""} with submissions</p>
          </div>
          <button onClick={nextMonth}
            className="w-7 h-7 rounded-full border border-border flex items-center justify-center text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M9 18l6-6-6-6"/></svg>
          </button>
        </div>

        {/* Day header */}
        <div className="grid grid-cols-7 mb-2">
          {["S","M","T","W","T","F","S"].map((d, i) => (
            <div key={i} className="text-center">
              <span className="text-xs font-semibold text-muted-foreground">{d}</span>
            </div>
          ))}
        </div>

        {/* Day cells */}
        <div className="grid grid-cols-7 gap-y-1">
          {cells.map((d, i) => {
            if (d === null) return <div key={`pad-${i}`} className="py-2" />
            const key   = cellKey(d)
            const count = byDate[key]?.length ?? 0
            const isToday    = key === todayKey
            const isSelected = d === selectedDay

            return (
              <button
                key={key}
                onClick={() => setSelectedDay(isSelected ? null : d)}
                className={`relative flex flex-col items-center justify-center py-2 rounded-lg transition-all mx-0.5 ${
                  isSelected ? "ring-2 ring-primary ring-offset-1" : ""
                } ${count > 0 ? intensityClass(count) + " cursor-pointer" : "hover:bg-muted/30"}`}
              >
                <span className={`text-sm leading-none ${
                  isToday ? "font-extrabold text-primary underline underline-offset-2" : textClass(count)
                }`}>
                  {d}
                </span>
              </button>
            )
          })}
        </div>

        {/* Legend */}
        <div className="flex items-center justify-between mt-5 pt-4 border-t border-border">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Submissions</span>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-muted-foreground">Low</span>
            {[
              "bg-secondary/40 border border-primary/15",
              "bg-secondary border border-primary/25",
              "bg-primary/40 border border-primary/40",
              "bg-primary/70",
              "bg-primary",
            ].map((cls, i) => (
              <div key={i} className={`w-5 h-5 rounded ${cls}`} />
            ))}
            <span className="text-[10px] text-muted-foreground">High</span>
          </div>
        </div>
      </div>

      {/* ── Day detail panel ── */}
      <div className="lg:w-52 shrink-0">
        <div className="border border-border rounded-2xl p-4 h-full bg-background/50">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-6 h-6 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <svg className="w-3.5 h-3.5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>
              </svg>
            </div>
            <div>
              <p className="text-xs font-bold text-foreground">{panelLabel}</p>
              <p className="text-[10px] text-muted-foreground">{panelReports.length} report{panelReports.length !== 1 ? "s" : ""}</p>
            </div>
          </div>

          {panelReports.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 gap-2 text-muted-foreground">
              <svg className="w-8 h-8 opacity-25" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>
              </svg>
              <p className="text-xs">No submissions</p>
            </div>
          ) : (
            <div className="space-y-2">
              {panelReports.map(r => {
                const title = titleFromContent(r.content)
                const dept  = EMPLOYEE_DEPARTMENTS[r.author.employee_id]
                return (
                  <div key={r.id} className="bg-card border border-border rounded-xl p-2.5">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <div className={`w-5 h-5 rounded-full ${avatarBg(r.author.first_name)} flex items-center justify-center text-white text-[9px] font-bold shrink-0`}>
                        {initials(r.author.first_name, r.author.last_name)}
                      </div>
                      <span className="text-[11px] font-semibold text-foreground truncate">
                        {r.author.first_name} {r.author.last_name}
                      </span>
                    </div>
                    <p className="text-[10px] text-muted-foreground truncate mb-1.5">{title}</p>
                    <div className="flex items-center gap-1">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        r.review_status === "approved" ? "bg-primary" :
                        r.review_status === "needs_changes" ? "bg-red-400" : "bg-orange-400"
                      }`}/>
                      <span className="text-[10px] text-muted-foreground">
                        {r.review_status === "approved" ? "Approved" :
                         r.review_status === "needs_changes" ? "Changes" : "Pending"}
                      </span>
                      {dept && (
                        <span className={`ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded border ${dept.color}`}>
                          {dept.code}
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────

type ViewMode = "list" | "calendar"

export default function AdminReportsClient() {
  const [reports, setReports]           = useState<DailyReport[]>(mockAdminReports)
  const [query, setQuery]               = useState("")
  const [deptFilter, setDeptFilter]     = useState("all")
  const [empFilter, setEmpFilter]       = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [dateRange, setDateRange]       = useState("7")
  const [today, setToday]               = useState<Date | null>(null)
  const [viewMode, setViewMode]         = useState<ViewMode>("list")
  const [selectedReport, setSelectedReport] = useState<DailyReport | null>(null)
  const [page, setPage]                 = useState(1)
  const PER_PAGE = 5

  useEffect(() => { setToday(new Date()) }, [])

  const totalEmployees = new Set(reports.map(r => r.author.id)).size
  const submitted      = reports.filter(r => r.status === "submitted").length

  const employees = Array.from(new Map(reports.map(r => [r.author.id, r.author])).values())
  const depts     = Array.from(new Set(reports.map(r => EMPLOYEE_DEPARTMENTS[r.author.employee_id]?.name).filter(Boolean)))

  const filtered = reports.filter(r => {
    const q      = query.trim().toLowerCase()
    const matchQ = !q ||
      `${r.author.first_name} ${r.author.last_name}`.toLowerCase().includes(q) ||
      r.author.employee_id.toLowerCase().includes(q) ||
      r.content.toLowerCase().includes(q)
    const matchDept   = deptFilter === "all" || EMPLOYEE_DEPARTMENTS[r.author.employee_id]?.name === deptFilter
    const matchEmp    = empFilter  === "all" || r.author.id === empFilter
    const matchStatus = statusFilter === "all" ||
      (statusFilter === "submitted"    && r.status === "submitted") ||
      (statusFilter === "approved"     && r.review_status === "approved") ||
      (statusFilter === "pending"      && (r.review_status === "pending" || r.review_status === null)) ||
      (statusFilter === "needs_changes"&& r.review_status === "needs_changes")
    let matchDate = true
    if (dateRange !== "all" && today) {
      const cutoff = new Date(today); cutoff.setDate(cutoff.getDate() - Number(dateRange))
      matchDate = new Date(r.report_date) >= cutoff
    }
    return matchQ && matchDept && matchEmp && matchStatus && matchDate
  })

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE))
  useEffect(() => { setPage(1) }, [filtered.length])
  const paginated = filtered.slice((page-1)*PER_PAGE, page*PER_PAGE)

  function handleReview(id: string, status: "approved" | "needs_changes", comment: string) {
    setReports(prev => prev.map(r => {
      if (r.id !== id) return r
      const newReview = {
        id: `rv-${Date.now()}`, report_id: id,
        reviewer: { id:"a0", email:"mamata@pocomat.com", employee_id:"EMP0000", role:"admin", first_name:"Mamata", last_name:"Thapa" },
        status: status as "approved" | "needs_changes", comment,
        reviewed_at: new Date().toISOString(), created_at: new Date().toISOString(),
      }
      return { ...r, review_status: status as ComputedReviewStatus, latest_review: newReview }
    }))
    setSelectedReport(null)
  }

  function resetFilters() {
    setQuery(""); setDeptFilter("all"); setEmpFilter("all")
    setStatusFilter("all"); setDateRange("7"); setPage(1)
  }

  return (
    <div className="space-y-5 py-4">

      {/* ── Hero banner ── */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary to-emerald-500 px-6 py-5 shadow-sm">
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <svg className="absolute bottom-0 left-0 w-full" viewBox="0 0 400 60" preserveAspectRatio="none" fill="white">
            <path d="M0 60 L80 15 L160 35 L240 5 L320 30 L400 0 L400 60 Z" opacity="0.3"/>
          </svg>
        </div>
        <div className="absolute -top-4 -right-4 w-24 h-24 rounded-full bg-white/10 pointer-events-none"/>
        <div className="relative flex items-center gap-4">
          <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-sm shrink-0">
            <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/>
              <rect x="9" y="3" width="6" height="4" rx="1"/>
              <path d="M9 12h6M9 16h4"/>
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-white">Team Daily Reports</h1>
            <p className="text-sm text-white/80 mt-0.5">Track and review daily work reports submitted by your team members.</p>
          </div>
        </div>
      </div>

      {/* ── Stats cards ── */}
      <div className="grid grid-cols-2 gap-4">
        {[
          {
            label: "Total Employees", value: totalEmployees, sub: "+2 this month",
            icon: (
              <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                <svg className="w-5 h-5 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path d="M17 20h5v-2a4 4 0 00-5-3.87M9 20H4v-2a4 4 0 015-3.87M12 12a4 4 0 100-8 4 4 0 000 8z"/>
                </svg>
              </div>
            ),
          },
          {
            label: "Reports Submitted", value: submitted, sub: "+90.5% today",
            icon: (
              <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center">
                <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/>
                  <rect x="9" y="3" width="6" height="4" rx="1"/>
                </svg>
              </div>
            ),
          },
        ].map(s => (
          <div key={s.label} className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3 shadow-sm">
            {s.icon}
            <div>
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <p className="text-2xl font-extrabold text-foreground leading-tight">{s.value}</p>
              <p className="text-xs text-primary font-medium mt-0.5">{s.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Filters ── */}
      <div className="bg-card border border-border rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/></svg>
          <p className="text-sm font-bold text-foreground">Filters</p>
        </div>
        <div className="relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
          <input type="text" placeholder="Search employees, reports..." value={query} onChange={e => { setQuery(e.target.value); setPage(1) }}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-border bg-background text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition"/>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            {
              label: "DATE RANGE", value: dateRange, onChange: (v: string) => { setDateRange(v); setPage(1) },
              options: [["7","Last 7 Days"],["30","Last 30 Days"],["90","Last 90 Days"],["all","All Time"]],
            },
            {
              label: "DEPARTMENT", value: deptFilter, onChange: (v: string) => { setDeptFilter(v); setPage(1) },
              options: [["all","All Departments"], ...depts.map(d => [d, d])],
            },
            {
              label: "EMPLOYEE", value: empFilter, onChange: (v: string) => { setEmpFilter(v); setPage(1) },
              options: [["all","All Employees"], ...employees.map(e => [e.id, `${e.first_name} ${e.last_name}`])],
            },
            {
              label: "STATUS", value: statusFilter, onChange: (v: string) => { setStatusFilter(v); setPage(1) },
              options: [["all","All Status"],["submitted","Submitted"],["pending","Pending"],["approved","Approved"],["needs_changes","Needs Changes"]],
            },
          ].map(f => (
            <div key={f.label}>
              <label className="block text-[10px] font-bold text-muted-foreground tracking-widest mb-1">{f.label}</label>
              <select value={f.value} onChange={e => f.onChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition">
                {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
          ))}
        </div>
        <div className="flex gap-2 justify-end">
          <button onClick={resetFilters}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border text-xs font-semibold text-muted-foreground hover:bg-muted/50 transition-colors">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M1 4v6h6M23 20v-6h-6"/><path d="M20.49 9A9 9 0 005.64 5.64L1 10M23 14l-4.64 4.36A9 9 0 013.51 15"/></svg>
            Reset
          </button>
          <button className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition-colors shadow-sm">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/></svg>
            Apply Filters
          </button>
        </div>
      </div>

      {/* ── Table / Calendar ── */}
      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        {/* Header row */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-primary flex items-center justify-center shrink-0">
              <svg className="w-4 h-4 text-primary-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/>
                <rect x="9" y="3" width="6" height="4" rx="1"/>
              </svg>
            </div>
            <p className="text-sm font-bold text-foreground">Daily Reports</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewMode === "list" ? "bg-primary text-primary-foreground shadow-sm" : "border border-border text-muted-foreground hover:bg-muted/50"
              }`}>
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/></svg>
              List View
            </button>
            <button onClick={() => setViewMode("calendar")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                viewMode === "calendar" ? "bg-primary text-primary-foreground shadow-sm" : "border border-border text-muted-foreground hover:bg-muted/50"
              }`}>
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
              Calendar View
            </button>
          </div>
        </div>

        {/* Content */}
        {viewMode === "calendar" ? (
          <CalendarView reports={filtered} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[700px]">
                <thead>
                  <tr className="border-b border-border bg-muted/10">
                    {["#","Employee","Department","Report Summary","Status","Submitted At","Actions"].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {paginated.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-14 text-center">
                        <div className="flex flex-col items-center gap-2 text-muted-foreground">
                          <svg className="w-8 h-8 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/></svg>
                          <p className="text-sm">No reports match your filters.</p>
                        </div>
                      </td>
                    </tr>
                  ) : paginated.map((r, i) => {
                    const { date, time } = r.submitted_at ? fmtDateTime(r.submitted_at) : fmtDateTime(r.report_date)
                    const title   = titleFromContent(r.content)
                    const snippet = title.length > 38 ? title.slice(0, 38) + "..." : title
                    return (
                      <tr key={r.id} className="hover:bg-muted/15 transition-colors group">
                        <td className="px-4 py-3.5 text-xs text-muted-foreground">{(page-1)*PER_PAGE+i+1}</td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <div className={`w-8 h-8 rounded-full ${avatarBg(r.author.first_name)} flex items-center justify-center text-white text-xs font-bold shrink-0`}>
                              {initials(r.author.first_name, r.author.last_name)}
                            </div>
                            <div>
                              <p className="text-xs font-semibold text-foreground">{r.author.first_name} {r.author.last_name}</p>
                              <p className="text-[11px] text-muted-foreground">{r.author.employee_id}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5"><DeptBadge empId={r.author.employee_id}/></td>
                        <td className="px-4 py-3.5 max-w-[180px]">
                          <p className="text-xs text-foreground truncate">{snippet}</p>
                        </td>
                        <td className="px-4 py-3.5"><ReviewBadge status={r.review_status}/></td>
                        <td className="px-4 py-3.5">
                          <p className="text-xs font-semibold text-foreground">{date}</p>
                          <p className="text-[11px] text-muted-foreground">{time}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1">
                            <button onClick={() => setSelectedReport(r)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-primary hover:bg-primary/10 transition-colors">
                              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                              View
                            </button>
                            <button className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors">
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="5" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="19" r="1" fill="currentColor"/></svg>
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
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-border bg-muted/5">
              <p className="text-xs text-muted-foreground">
                Showing {filtered.length === 0 ? 0 : (page-1)*PER_PAGE+1}–{Math.min(page*PER_PAGE, filtered.length)} of {filtered.length} reports
              </p>
              <div className="flex items-center gap-1">
                <button onClick={() => setPage(p => Math.max(1,p-1))} disabled={page===1}
                  className="p-1.5 rounded-lg border border-border text-muted-foreground hover:bg-muted/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M15 18l-6-6 6-6"/></svg>
                </button>
                {Array.from({length: totalPages}, (_,i) => i+1).map(n => (
                  <button key={n} onClick={() => setPage(n)}
                    className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors ${n===page ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:bg-muted/50"}`}>
                    {n}
                  </button>
                ))}
                <button onClick={() => setPage(p => Math.min(totalPages,p+1))} disabled={page===totalPages}
                  className="p-1.5 rounded-lg border border-border text-muted-foreground hover:bg-muted/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M9 18l6-6-6-6"/></svg>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Detail panel */}
      {selectedReport && (
        <ReportDetailPanel
          report={selectedReport}
          onClose={() => setSelectedReport(null)}
          onReview={handleReview}
        />
      )}
    </div>
  )
}

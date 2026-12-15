"use client"

import { useState, useEffect, useCallback } from "react"
import type { DailyReport, ReportListParams } from "@/types/dailyReport"
import { dailyReportService } from "@/services/dailyReportService"
import { departmentService } from "@/services/departmentService"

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

const DEPT_COLORS = [
  "text-blue-700 border-blue-200 bg-blue-50",
  "text-purple-700 border-purple-200 bg-purple-50",
  "text-orange-700 border-orange-200 bg-orange-50",
  "text-teal-700 border-teal-200 bg-teal-50",
  "text-pink-700 border-pink-200 bg-pink-50",
  "text-indigo-700 border-indigo-200 bg-indigo-50",
]
function deptColor(name: string) {
  let h = 0; for (const c of name) h = c.charCodeAt(0) + ((h << 5) - h)
  return DEPT_COLORS[Math.abs(h) % DEPT_COLORS.length]
}

// ── Badges ────────────────────────────────────────────────────────────────────

function ReviewBadge({ status }: { status: string | null }) {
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

function DeptBadge({ name }: { name?: string | null }) {
  if (!name) return <span className="text-xs text-muted-foreground">—</span>
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold border ${deptColor(name)}`}>
      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
      </svg>
      {name}
    </span>
  )
}

// ── Report Detail Side Panel ──────────────────────────────────────────────────

function ReportDetailPanel({ report, onClose, onReview }: {
  report: DailyReport
  onClose: () => void
  onReview: (id: string, status: "approved" | "needs_changes", comment: string) => Promise<void>
}) {
  const [mode, setMode] = useState<"view" | "requestChanges">("view")
  const [comment, setComment] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  const title      = titleFromContent(report.content)
  const body       = bodyFromContent(report.content)
  const { date, time } = fmtDateTime(report.reportDate)
  const submittedAt = report.submittedAt ? fmtDateTime(report.submittedAt) : null
  const isReviewable = report.status === "submitted" && report.reviewStatus !== "approved"

  async function handleApprove() {
    setSubmitting(true)
    setError("")
    try {
      await onReview(report.id, "approved", "")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to approve.")
      setSubmitting(false)
    }
  }

  async function handleRequestChanges(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError("")
    try {
      await onReview(report.id, "needs_changes", comment)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send feedback.")
      setSubmitting(false)
    }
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
              <div className={`w-10 h-10 rounded-full ${avatarBg(report.author.firstName)} flex items-center justify-center text-white text-sm font-bold shrink-0`}>
                {initials(report.author.firstName, report.author.lastName)}
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">{report.author.firstName} {report.author.lastName}</p>
                <p className="text-xs text-muted-foreground">{report.author.employeeId}</p>
              </div>
            </div>
            <DeptBadge name={report.project?.name ?? null} />
          </div>

          {/* Status row */}
          <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-border">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary text-primary text-xs font-semibold border border-primary/20">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path d="M20 6L9 17l-5-5"/></svg>
              Submitted
            </span>
            {report.project && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted text-muted-foreground text-xs font-semibold">
                {report.project.name}
              </span>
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
          {report.latestReview && (
            <div>
              <p className="text-[10px] font-bold text-muted-foreground tracking-widest mb-2">REVIEW</p>
              <div className={`p-3.5 rounded-xl border ${report.latestReview.status === "approved" ? "bg-secondary/40 border-primary/20" : "bg-red-50 border-red-200"}`}>
                <div className="flex items-center gap-2 mb-1.5">
                  <ReviewBadge status={report.latestReview.status} />
                  <span className="text-xs text-muted-foreground">by {report.latestReview.reviewer.firstName} {report.latestReview.reviewer.lastName}</span>
                </div>
                {report.latestReview.comment && <p className="text-xs text-foreground">{report.latestReview.comment}</p>}
              </div>
            </div>
          )}

          {error && <p className="text-xs text-destructive bg-destructive/10 rounded-xl px-3 py-2">{error}</p>}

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

        {/* Footer */}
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

// ── Calendar View ─────────────────────────────────────────────────────────────

function CalendarView({ reports }: { reports: DailyReport[] }) {
  const now = new Date()
  const [viewYear, setViewYear]   = useState(now.getFullYear())
  const [viewMonth, setViewMonth] = useState(now.getMonth())
  const [selectedDay, setSelectedDay] = useState<number | null>(null)

  const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"]

  const firstDay    = new Date(viewYear, viewMonth, 1).getDay()
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()

  const byDate: Record<string, DailyReport[]> = {}
  reports.forEach(r => {
    if (!byDate[r.reportDate]) byDate[r.reportDate] = []
    byDate[r.reportDate].push(r)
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

  const cells: (number | null)[] = []
  for (let i = 0; i < firstDay; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(d)
  while (cells.length % 7 !== 0) cells.push(null)

  const todayKey = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`
  const panelKey = selectedDay ? cellKey(selectedDay) : todayKey
  const panelDate = selectedDay ? `${monthNames[viewMonth]} ${selectedDay}` : `${monthNames[now.getMonth()]} ${now.getDate()}`
  const panelLabel = selectedDay ? panelDate : `Today — ${panelDate}`
  const panelReports = byDate[panelKey] ?? []

  return (
    <div className="flex flex-col lg:flex-row gap-6 p-5">

      {/* Calendar grid */}
      <div className="flex-1 min-w-0">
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

        <div className="grid grid-cols-7 mb-2">
          {["S","M","T","W","T","F","S"].map((d, i) => (
            <div key={i} className="text-center">
              <span className="text-xs font-semibold text-muted-foreground">{d}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-y-1">
          {cells.map((d, i) => {
            if (d === null) return <div key={`pad-${i}`} className="py-2" />
            const key   = cellKey(d)
            const count = byDate[key]?.length ?? 0
            const isToday    = key === todayKey
            const isSelected = d === selectedDay
            return (
              <button key={key} onClick={() => setSelectedDay(isSelected ? null : d)}
                className={`relative flex flex-col items-center justify-center py-2 rounded-lg transition-all mx-0.5 ${
                  isSelected ? "ring-2 ring-primary ring-offset-1" : ""
                } ${count > 0 ? intensityClass(count) + " cursor-pointer" : "hover:bg-muted/30"}`}>
                <span className={`text-sm leading-none ${
                  isToday ? "font-extrabold text-primary underline underline-offset-2" : textClass(count)
                }`}>{d}</span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center justify-between mt-5 pt-4 border-t border-border">
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Submissions</span>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-muted-foreground">Low</span>
            {["bg-secondary/40 border border-primary/15","bg-secondary border border-primary/25","bg-primary/40 border border-primary/40","bg-primary/70","bg-primary"].map((cls, i) => (
              <div key={i} className={`w-5 h-5 rounded ${cls}`} />
            ))}
            <span className="text-[10px] text-muted-foreground">High</span>
          </div>
        </div>
      </div>

      {/* Day detail panel */}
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
                return (
                  <div key={r.id} className="bg-card border border-border rounded-xl p-2.5">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <div className={`w-5 h-5 rounded-full ${avatarBg(r.author.firstName)} flex items-center justify-center text-white text-[9px] font-bold shrink-0`}>
                        {initials(r.author.firstName, r.author.lastName)}
                      </div>
                      <span className="text-[11px] font-semibold text-foreground truncate">
                        {r.author.firstName} {r.author.lastName}
                      </span>
                    </div>
                    <p className="text-[10px] text-muted-foreground truncate mb-1.5">{title}</p>
                    <div className="flex items-center gap-1">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        r.reviewStatus === "approved" ? "bg-primary" :
                        r.reviewStatus === "needs_changes" ? "bg-red-400" : "bg-orange-400"
                      }`}/>
                      <span className="text-[10px] text-muted-foreground">
                        {r.reviewStatus === "approved" ? "Approved" :
                         r.reviewStatus === "needs_changes" ? "Changes" : "Pending"}
                      </span>
                      {r.project && (
                        <span className="ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded border text-blue-700 border-blue-200 bg-blue-50 truncate max-w-[50px]">
                          {r.project.name.slice(0, 4)}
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
const PER_PAGE = 5

export default function AdminReportsClient() {
  const [reports, setReports]           = useState<DailyReport[]>([])
  const [totalCount, setTotalCount]     = useState(0)
  const [loading, setLoading]           = useState(true)
  const [error, setError]               = useState("")
  const [departments, setDepartments]   = useState<{ id: string; name: string }[]>([])

  const [query, setQuery]               = useState("")
  const [deptFilter, setDeptFilter]     = useState("all")
  const [empFilter, setEmpFilter]       = useState("all")
  const [statusFilter, setStatusFilter] = useState("")
  const [dateRange, setDateRange]       = useState("7")

  const [viewMode, setViewMode]         = useState<ViewMode>("list")
  const [selectedReport, setSelectedReport] = useState<DailyReport | null>(null)
  const [page, setPage]                 = useState(1)

  // Load departments once for filter dropdown
  useEffect(() => {
    departmentService.getDepartments({ page_size: 100 })
      .then(res => setDepartments(res.results.map(d => ({ id: d.id, name: d.name }))))
      .catch(() => {})
  }, [])

  function dateRangeBounds() {
    if (dateRange === "all") return {}
    const to = new Date()
    const from = new Date()
    from.setDate(from.getDate() - Number(dateRange))
    return { dateFrom: from.toISOString().slice(0, 10), dateTo: to.toISOString().slice(0, 10) }
  }

  const fetchReports = useCallback(async (p: number) => {
    setLoading(true)
    setError("")
    try {
      const bounds = dateRangeBounds()
      const params: ReportListParams = {
        page: p,
        pageSize: PER_PAGE,
        status: statusFilter as ReportListParams["status"] || undefined,
        ...bounds,
        ordering: "-report_date",
      }
      // Use getAllReports for admin — sees all employees
      const result = await dailyReportService.getAllReports(params)
      setReports(result.results)
      setTotalCount(result.count)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load reports.")
    } finally {
      setLoading(false)
    }
  }, [dateRange, statusFilter]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setPage(1)
    fetchReports(1)
  }, [fetchReports])

  // Client-side filters for dept, employee, search (applied on top of server results)
  const filtered = reports.filter(r => {
    const q = query.trim().toLowerCase()
    const matchQ = !q ||
      `${r.author.firstName} ${r.author.lastName}`.toLowerCase().includes(q) ||
      r.author.employeeId.toLowerCase().includes(q) ||
      r.content.toLowerCase().includes(q)
    const matchEmp  = empFilter === "all" || r.author.id === empFilter
    return matchQ && matchEmp
  })

  const totalPages = Math.max(1, Math.ceil(totalCount / PER_PAGE))

  // Unique employees from loaded reports for filter dropdown
  const employees = Array.from(new Map(reports.map(r => [r.author.id, r.author])).values())

  async function handleReview(id: string, status: "approved" | "needs_changes", comment: string) {
    const updated = await dailyReportService.reviewReport(id, { status, comment })
    setReports(prev => prev.map(r => r.id === id ? updated : r))
    setSelectedReport(null)
  }

  function resetFilters() {
    setQuery(""); setDeptFilter("all"); setEmpFilter("all")
    setStatusFilter(""); setDateRange("7"); setPage(1)
  }

  const submittedCount = reports.filter(r => r.status === "submitted").length
  const uniqueEmployees = new Set(reports.map(r => r.author.id)).size

  return (
    <div className="space-y-5 w-full">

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
        <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3 shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
            <svg className="w-5 h-5 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M17 20h5v-2a4 4 0 00-5-3.87M9 20H4v-2a4 4 0 015-3.87M12 12a4 4 0 100-8 4 4 0 000 8z"/>
            </svg>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Total Employees</p>
            <p className="text-2xl font-extrabold text-foreground leading-tight">{uniqueEmployees}</p>
            <p className="text-xs text-primary font-medium mt-0.5">+2 this month</p>
          </div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-4 flex items-center gap-3 shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center shrink-0">
            <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/>
              <rect x="9" y="3" width="6" height="4" rx="1"/>
            </svg>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Reports Submitted</p>
            <p className="text-2xl font-extrabold text-foreground leading-tight">{submittedCount}</p>
            <p className="text-xs text-primary font-medium mt-0.5">+90.5% today</p>
          </div>
        </div>
      </div>

      {/* ── Filters ── */}
      <div className="bg-card border border-border rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/></svg>
          <p className="text-sm font-bold text-foreground">Filters</p>
        </div>
        <div className="relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
          <input type="text" placeholder="Search employees, reports..." value={query}
            onChange={e => { setQuery(e.target.value); setPage(1) }}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-border bg-background text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition"/>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            {
              label: "DATE RANGE", value: dateRange,
              onChange: (v: string) => { setDateRange(v); setPage(1) },
              options: [["7","Last 7 Days"],["30","Last 30 Days"],["90","Last 90 Days"],["all","All Time"]],
            },
            {
              label: "DEPARTMENT", value: deptFilter,
              onChange: (v: string) => { setDeptFilter(v); setPage(1) },
              options: [["all","All Departments"], ...departments.map(d => [d.id, d.name])],
            },
            {
              label: "EMPLOYEE", value: empFilter,
              onChange: (v: string) => { setEmpFilter(v); setPage(1) },
              options: [["all","All Employees"], ...employees.map(e => [e.id, `${e.firstName} ${e.lastName}`])],
            },
            {
              label: "STATUS", value: statusFilter,
              onChange: (v: string) => { setStatusFilter(v); setPage(1) },
              options: [["","All Status"],["submitted","Submitted"],["draft","Draft"]],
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
          <button onClick={() => fetchReports(1)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition-colors shadow-sm">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/></svg>
            Apply Filters
          </button>
        </div>
      </div>

      {/* ── Table / Calendar card ── */}
      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden w-full">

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
        ) : loading ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
            <svg className="w-6 h-6 animate-spin text-primary" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth={4}/>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
            </svg>
            <p className="text-sm">Loading reports…</p>
          </div>
        ) : error ? (
          <div className="px-5 py-10 text-center text-sm text-destructive">{error}</div>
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
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-14 text-center">
                        <div className="flex flex-col items-center gap-2 text-muted-foreground">
                          <svg className="w-8 h-8 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                            <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/>
                          </svg>
                          <p className="text-sm">No reports match your filters.</p>
                        </div>
                      </td>
                    </tr>
                  ) : filtered.map((r, i) => {
                    const { date, time } = r.submittedAt ? fmtDateTime(r.submittedAt) : fmtDateTime(r.reportDate)
                    const title   = titleFromContent(r.content)
                    const snippet = title.length > 38 ? title.slice(0, 38) + "…" : title
                    return (
                      <tr key={r.id} className="hover:bg-muted/15 transition-colors group">
                        <td className="px-4 py-3.5 text-xs text-muted-foreground">{(page-1)*PER_PAGE+i+1}</td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <div className={`w-8 h-8 rounded-full ${avatarBg(r.author.firstName)} flex items-center justify-center text-white text-xs font-bold shrink-0`}>
                              {initials(r.author.firstName, r.author.lastName)}
                            </div>
                            <div>
                              <p className="text-xs font-semibold text-foreground">{r.author.firstName} {r.author.lastName}</p>
                              <p className="text-[11px] text-muted-foreground">{r.author.employeeId}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <DeptBadge name={r.project?.name ?? null} />
                        </td>
                        <td className="px-4 py-3.5 max-w-[180px]">
                          <p className="text-xs text-foreground truncate">{snippet}</p>
                        </td>
                        <td className="px-4 py-3.5"><ReviewBadge status={r.reviewStatus}/></td>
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
                Showing {totalCount === 0 ? 0 : (page-1)*PER_PAGE+1}–{Math.min(page*PER_PAGE, totalCount)} of {totalCount} reports
              </p>
              <div className="flex items-center gap-1">
                <button onClick={() => { setPage(p => Math.max(1,p-1)); fetchReports(Math.max(1, page-1)) }} disabled={page===1}
                  className="p-1.5 rounded-lg border border-border text-muted-foreground hover:bg-muted/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M15 18l-6-6 6-6"/></svg>
                </button>
                {Array.from({length: totalPages}, (_,i) => i+1).slice(Math.max(0,page-3), Math.min(totalPages,page+2)).map(n => (
                  <button key={n} onClick={() => { setPage(n); fetchReports(n) }}
                    className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors ${n===page ? "bg-primary text-primary-foreground" : "border border-border text-muted-foreground hover:bg-muted/50"}`}>
                    {n}
                  </button>
                ))}
                <button onClick={() => { setPage(p => Math.min(totalPages,p+1)); fetchReports(Math.min(totalPages, page+1)) }} disabled={page===totalPages}
                  className="p-1.5 rounded-lg border border-border text-muted-foreground hover:bg-muted/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M9 18l6-6-6-6"/></svg>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Detail side panel */}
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

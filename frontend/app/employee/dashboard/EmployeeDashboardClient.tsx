"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePolicy } from "@/hooks/usePolicy";
import {
  formatAttendanceStatusLabel,
  formatFullDayReference,
  formatWorkedMinutes,
  shouldShowAttendanceStatus,
} from "@/lib/attendanceRules";
import { formatTimeInTimezone } from "@/lib/dates";
import { formatWorkingHoursLabel } from "@/lib/policy";
import type { AttendanceDay } from "@/types/attendance";
import type { DailyReport } from "@/types/dailyReport";
import type { LeaveBalance } from "@/types/leave";
import type { UserProfile } from "@/types/profile";

interface Props {
  user: UserProfile;
  leaveBalances: LeaveBalance[];
  pendingLeaveCount: number;
  recentReports: DailyReport[];
  todayAttendance?: AttendanceDay | null;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function greeting(d: Date | null) {
  if (!d) return "Hello";
  const h = d.getHours();
  if (h < 12) return "Good Morning";
  if (h < 17) return "Good Afternoon";
  return "Good Evening";
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const h = Math.floor(diff / 3600000);
  if (h < 1) return "Just now";
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const num = (v: string) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
};

// ── Donut chart ───────────────────────────────────────────────────────────────
const SIZE = 110;
const CENTER = SIZE / 2;
const RADIUS = 44;
const STROKE = 10;
const CIRC = 2 * Math.PI * RADIUS;

interface Segment {
  key: string;
  value: number;
  color: string;
}

function LeaveDonut({
  total,
  segments,
  centerValue,
}: {
  total: number;
  segments: Segment[];
  centerValue: number;
}) {
  // Each segment starts where the previous one ended
  let offset = 0;
  const arcs = segments
    .filter((s) => s.value > 0 && total > 0)
    .map((s) => {
      const len = Math.min((s.value / total) * CIRC, CIRC);
      const arc = { ...s, len, offset };
      offset += len;
      return arc;
    });

  return (
    <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
        {/* Rotate so the ring starts at 12 o'clock */}
        <g transform={`rotate(-90 ${CENTER} ${CENTER})`}>
          {/* Background track */}
          <circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            fill="none"
            stroke="var(--border)"
            strokeWidth={STROKE}
          />
          {arcs.map((a) => (
            <circle
              key={a.key}
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              fill="none"
              stroke={a.color}
              strokeWidth={STROKE}
              strokeDasharray={`${a.len} ${CIRC - a.len}`}
              strokeDashoffset={-a.offset}
            />
          ))}
        </g>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <p className="text-xl font-extrabold text-foreground leading-none">{centerValue}</p>
        <p className="text-[10px] text-muted-foreground">Days</p>
        <p className="text-[9px] text-muted-foreground">Total Leave</p>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function EmployeeDashboardClient({
  user,
  leaveBalances,
  pendingLeaveCount,
  recentReports,
  todayAttendance,
}: Props) {
  const { policy } = usePolicy();
  const p = user.profile;
  const dept = user.departments[0];
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
  }, []);

  const firstName = p?.first_name || user.email.split("@")[0] || "there";

  // Aggregate leave balance (sum across all types)
  const formatDays = (n: number) => Number(n.toFixed(1));
  const totalAllocated = formatDays(leaveBalances.reduce((s, b) => s + b.allocatedDays, 0));
  const totalCarried = formatDays(leaveBalances.reduce((s, b) => s + b.carriedInDays, 0));
  const totalMonthly = formatDays(
    leaveBalances.reduce(
      (s, b) => s + (b.monthlyAllowance > 0 ? b.monthlyAllowance : Math.max(0, b.allocatedDays - b.carriedInDays)),
      0,
    ),
  );
  const totalUsed = formatDays(leaveBalances.reduce((s, b) => s + b.usedDays, 0));
  const totalPending = formatDays(leaveBalances.reduce((s, b) => s + b.pendingDays, 0));
  const totalRemaining = formatDays(leaveBalances.reduce((s, b) => s + b.remainingDays, 0));

  const donutSegments: Segment[] = [
    { key: "used", value: totalUsed, color: "var(--muted-foreground)" },
    { key: "pending", value: totalPending, color: "#f97316" },
    { key: "available", value: totalRemaining, color: "var(--primary)" },
  ];

  // Recent activities from real report data
  const activities = [
    ...recentReports.slice(0, 2).map((r) => ({
      id: r.id,
      icon: "report",
      title: r.status === "submitted" ? "Daily Report Submitted" : "Daily Report Draft",
      sub: `For ${r.reportDate}`,
      time: r.submittedAt ? timeAgo(r.submittedAt) : "Draft",
    })),
    ...(dept
      ? [
          {
            id: "act-dept",
            icon: "dept",
            title: "Department Membership",
            sub: dept.department_name,
            time: dept.start_date,
          },
        ]
      : []),
  ];

  const firstInText = formatTimeInTimezone(todayAttendance?.first_in, policy.business_timezone);
  const lastOutText = formatTimeInTimezone(todayAttendance?.last_out, policy.business_timezone);
  const workedText = todayAttendance?.worked_minutes
    ? formatWorkedMinutes(todayAttendance.worked_minutes)
    : "0h 0m";
  const showTodayStatus = todayAttendance
    ? shouldShowAttendanceStatus(todayAttendance)
    : false;
  const attendanceLabel = !todayAttendance
    ? "Not Recorded"
    : showTodayStatus
      ? formatAttendanceStatusLabel(todayAttendance.status)
      : workedText;

  // Stat cards
  const statCards = [
    {
      label: "Today's Attendance",
      value: attendanceLabel,
      sub: todayAttendance?.first_in ? `Clocked in at ${firstInText}` : "No punch recorded yet",
      icon: (
        <div className="w-11 h-11 rounded-xl bg-secondary flex items-center justify-center shrink-0">
          <svg className="w-5 h-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
        </div>
      ),
      badge: showTodayStatus ? (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </span>
      ) : null,
      href: "/employee/attendance",
    },
    {
      label: "Worked Hours Today",
      value: workedText,
      sub: `Full day: ${formatFullDayReference(policy.attendance.full_day_minutes)} (${formatWorkingHoursLabel(policy)})`,
      icon: (
        <div className="w-11 h-11 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
          <svg className="w-5 h-5 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <circle cx="12" cy="12" r="10" />
            <path d="M12 6v6l4 2" />
          </svg>
        </div>
      ),
      href: "/employee/attendance",
    },
    {
      label: "My Department",
      value: dept ? dept.department_name : "—",
      sub: dept ? `${dept.department_code} · Member` : "No department",
      icon: (
        <div className="w-11 h-11 rounded-xl bg-purple-50 flex items-center justify-center shrink-0">
          <svg className="w-5 h-5 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path d="M17 20h5v-2a4 4 0 00-5-3.87M9 20H4v-2a4 4 0 015-3.87M12 12a4 4 0 100-8 4 4 0 000 8z" />
          </svg>
        </div>
      ),
      href: dept ? `/employee/department/${dept.department_id}` : "/employee/department",
    },
  ];

  const quickLinks = [
    {
      label: "Submit Daily Report",
      href: "/employee/daily-reports",
      color: "bg-secondary",
      iconColor: "text-primary",
      icon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" />
          <rect x="9" y="3" width="6" height="4" rx="1" />
          <path d="M12 12v4M10 14h4" />
        </svg>
      ),
    },
    {
      label: "Request Leave",
      href: "/employee/leave/apply",
      color: "bg-blue-50",
      iconColor: "text-blue-500",
      icon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M12 22s-8-4.5-8-11.8A8 8 0 0112 2a8 8 0 018 8.2c0 7.3-8 11.8-8 11.8z" />
        </svg>
      ),
    },
    {
      label: "View My Department",
      href: dept ? `/employee/department/${dept.department_id}` : "/employee/department",
      color: "bg-indigo-50",
      iconColor: "text-indigo-500",
      icon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M17 20h5v-2a4 4 0 00-5-3.87M9 20H4v-2a4 4 0 015-3.87M12 12a4 4 0 100-8 4 4 0 000 8z" />
        </svg>
      ),
    },
    {
      label: "Update Profile",
      href: "/employee/profile",
      color: "bg-orange-50",
      iconColor: "text-orange-500",
      icon: (
        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
        </svg>
      ),
    },
  ];

  return (
    <div className="py-4 space-y-5 max-w-5xl">
      {/* ── Greeting banner ── */}
      <div className="relative overflow-hidden rounded-2xl bg-linear-to-r from-primary to-emerald-500 px-6 py-5 shadow-sm">
        <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full bg-white/10 pointer-events-none" />
        <div className="absolute top-4 right-24 w-14 h-14 rounded-full bg-white/10 pointer-events-none" />
        <div className="relative flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white">
              {greeting(now)}, {firstName}! 👋
            </h1>
            <p className="text-sm text-white/80 mt-1">
              Here&apos;s what&apos;s happening with your work today.
            </p>
          </div>
          {/* Illustration placeholder */}
          <div className="hidden sm:flex items-center justify-center w-20 h-16 shrink-0 opacity-80">
            <svg viewBox="0 0 80 64" fill="none" className="w-full h-full">
              <ellipse cx="40" cy="58" rx="30" ry="6" fill="white" fillOpacity=".15" />
              <rect x="12" y="18" width="56" height="36" rx="3" fill="white" fillOpacity=".2" />
              <rect x="16" y="22" width="48" height="28" rx="2" fill="white" fillOpacity=".25" />
              <circle cx="40" cy="8" r="8" fill="white" fillOpacity=".3" />
              <path d="M34 8c0-3.3 2.7-6 6-6s6 2.7 6 6" stroke="white" strokeWidth="1.5" strokeOpacity=".6" />
            </svg>
          </div>
        </div>
      </div>

      {/* ── Stat cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {statCards.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-2 hover:shadow-md transition-all group"
          >
            <div className="flex items-start justify-between">
              {s.icon}
              <svg
                className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 mt-1"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <p className="text-base font-extrabold text-foreground leading-tight">{s.value}</p>
                {s.badge}
              </div>
              <p className="text-xs mt-0.5 text-muted-foreground">{s.sub}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* ── Middle row: Today's Overview + Leave Balance ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Today's Overview */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
                <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <rect x="3" y="4" width="18" height="18" rx="2" />
                  <path d="M16 2v4M8 2v4M3 10h18" />
                </svg>
              </div>
              <p className="text-sm font-bold text-foreground">Today&apos;s Overview</p>
            </div>
            <Link
              href="/employee/attendance"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              View Details
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </Link>
          </div>

          <div className="space-y-3">
            {/* Clock In */}
            <div className="flex items-center gap-3">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                  todayAttendance?.first_in
                    ? "bg-primary"
                    : "border-2 border-border bg-muted"
                }`}
              >
                {todayAttendance?.first_in ? (
                  <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                ) : (
                  <div className="w-2 h-2 rounded-full bg-muted-foreground/40" />
                )}
              </div>
              <div className="flex-1">
                <p className="text-xs font-semibold text-foreground">Clock In</p>
                <p className="text-xs text-muted-foreground">
                  {todayAttendance?.first_in ? firstInText : "--:--"}
                </p>
              </div>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                  todayAttendance?.first_in
                    ? "bg-secondary text-primary font-bold border border-primary/20"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {todayAttendance?.first_in ? "Recorded" : "Not recorded"}
              </span>
            </div>

            {/* Connector line */}
            <div className="ml-3.5 w-px h-4 bg-border" />

            {/* Clock Out */}
            <div className="flex items-center gap-3">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                  todayAttendance?.last_out
                    ? "bg-primary"
                    : "border-2 border-border bg-muted"
                }`}
              >
                {todayAttendance?.last_out ? (
                  <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                ) : (
                  <div className="w-2 h-2 rounded-full bg-muted-foreground/40" />
                )}
              </div>
              <div className="flex-1">
                <p className="text-xs font-semibold text-foreground">Clock Out</p>
                <p className="text-xs text-muted-foreground">
                  {todayAttendance?.last_out ? lastOutText : "--:--"}
                </p>
              </div>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                  todayAttendance?.last_out
                    ? "bg-secondary text-primary font-bold border border-primary/20"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {todayAttendance?.last_out
                  ? "Recorded"
                  : todayAttendance?.first_in
                    ? "Pending"
                    : "Not recorded"}
              </span>
            </div>

            <div className="h-px bg-border" />

            {/* Today's project — links to department module */}
            <Link
              href={dept ? `/employee/department/${dept.department_id}` : "/employee/department"}
              className="flex items-center gap-3 group"
            >
              <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <svg className="w-3.5 h-3.5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <rect x="3" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="3" width="7" height="7" rx="1" />
                  <rect x="3" y="14" width="7" height="7" rx="1" />
                  <rect x="14" y="14" width="7" height="7" rx="1" />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-foreground">Today&apos;s Projects</p>
                <p className="text-xs text-muted-foreground truncate">
                  {dept ? dept.department_name + " Module Development" : "No active project"}
                </p>
              </div>
              <svg
                className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </Link>
          </div>
        </div>

        {/* Leave Balance — real data from GET /api/me/leave-balances */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
                <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path d="M12 22s-8-4.5-8-11.8A8 8 0 0112 2a8 8 0 018 8.2c0 7.3-8 11.8-8 11.8z" />
                </svg>
              </div>
              <p className="text-sm font-bold text-foreground">Leave Balance</p>
            </div>
            <Link
              href="/employee/leave"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              View Details
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </Link>
          </div>

          <div className="flex items-center gap-6">
            <LeaveDonut
              total={totalAllocated}
              segments={donutSegments}
              centerValue={totalRemaining}
            />

            {/* Legend */}
            <div className="space-y-2.5 flex-1">
              {[
                { label: "Available", value: totalRemaining, color: "bg-primary" },
                { label: "Used", value: totalUsed, color: "bg-muted-foreground" },
                { label: "Pending", value: totalPending, color: "bg-orange-400" },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <div className={`w-2.5 h-2.5 rounded-full ${item.color} shrink-0`} />
                    <span className="text-xs text-muted-foreground">{item.label}</span>
                  </div>
                  <span className="text-xs font-bold text-foreground">{item.value}</span>
                </div>
              ))}
              <div className="pt-1 border-t border-border text-[11px] text-muted-foreground flex justify-between">
                <span>This month: {totalMonthly}d</span>
                <span>Carried: {totalCarried}d</span>
              </div>
            </div>
          </div>

          {/* Pending notice */}
          {pendingLeaveCount > 0 && (
            <div className="mt-4 flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-secondary/50 border border-primary/20">
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-primary shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 8v4M12 16h.01" />
                </svg>
                <p className="text-xs text-foreground">
                  You have <span className="font-semibold">{pendingLeaveCount}</span> pending leave{" "}
                  {pendingLeaveCount === 1 ? "request" : "requests"}.
                </p>
              </div>
              <Link
                href="/employee/leave/history"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition-colors whitespace-nowrap shrink-0"
              >
                View Request
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* ── Bottom row: Recent Activities + Quick Links ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent Activities — real data from reports */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
                <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 6v6l4 2" />
                </svg>
              </div>
              <p className="text-sm font-bold text-foreground">Recent Activities</p>
            </div>
            <Link
              href="/employee/daily-reports"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              View All
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </Link>
          </div>

          <div className="space-y-3">
            {activities.map((a) => (
              <div key={a.id} className="flex items-start gap-3">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                    a.icon === "report" ? "bg-secondary" : a.icon === "leave" ? "bg-purple-50" : "bg-orange-50"
                  }`}
                >
                  {a.icon === "report" && (
                    <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" />
                      <rect x="9" y="3" width="6" height="4" rx="1" />
                    </svg>
                  )}
                  {a.icon === "leave" && (
                    <svg className="w-4 h-4 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path d="M12 22s-8-4.5-8-11.8A8 8 0 0112 2a8 8 0 018 8.2c0 7.3-8 11.8-8 11.8z" />
                    </svg>
                  )}
                  {a.icon === "dept" && (
                    <svg className="w-4 h-4 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <rect x="3" y="3" width="7" height="7" rx="1" />
                      <rect x="14" y="3" width="7" height="7" rx="1" />
                      <rect x="3" y="14" width="7" height="7" rx="1" />
                      <rect x="14" y="14" width="7" height="7" rx="1" />
                    </svg>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-foreground">{a.title}</p>
                  <p className="text-[11px] text-primary/80 mt-0.5 truncate">{a.sub}</p>
                </div>
                <span className="text-[11px] text-muted-foreground shrink-0">{a.time}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Links — connect to existing modules */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
              <svg className="w-4 h-4 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
              </svg>
            </div>
            <p className="text-sm font-bold text-foreground">Quick Links</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {quickLinks.map((q) => (
              <Link
                key={q.label}
                href={q.href}
                className={`flex flex-col items-center gap-2.5 p-4 rounded-2xl ${q.color} hover:opacity-80 hover:shadow-sm transition-all group`}
              >
                <div className={q.iconColor}>{q.icon}</div>
                <p className="text-xs font-semibold text-foreground text-center leading-tight">
                  {q.label}
                  <span className="inline-block ml-0.5 group-hover:translate-x-0.5 transition-transform"> →</span>
                </p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
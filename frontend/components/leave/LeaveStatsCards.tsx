"use client";

import { StatCard } from "@/components/shared/StatCard";
import { CalendarCheck, CalendarX, Clock, TrendingUp, Calendar } from "lucide-react";

interface BaseStats {
  pending?: number;
  approved?: number;
  rejected?: number;
}

interface EmployeeStats extends BaseStats {
  approvedThisYear?: number;
  upcomingApproved?: number;
  totalRemainingDays?: number;
}

interface AdminStats extends BaseStats {
  total?: number;
}

type LeaveStatsCardsProps =
  | {
      variant: "employee";
      stats: EmployeeStats;
      className?: string;
    }
  | {
      variant: "admin";
      stats: AdminStats;
      className?: string;
    };

/**
 * Grid of stat cards showing leave request summaries.
 * Responsive: 2 columns on mobile, 4 columns on desktop.
 * 
 * Employee variant: Pending, Approved (this year), Upcoming Approved, Total Remaining Days
 * Admin variant: Total, Pending, Approved, Rejected
 */
export function LeaveStatsCards(props: LeaveStatsCardsProps) {
  const { variant, stats, className = "" } = props;

  const cards = [];

  if (variant === "employee") {
    const employeeStats = stats as EmployeeStats;

    if (employeeStats.pending !== undefined) {
      cards.push(
        <StatCard
          key="pending"
          label="Pending Requests"
          value={employeeStats.pending}
          icon={<Clock className="h-5 w-5 md:h-6 md:w-6" />}
        />
      );
    }

    if (employeeStats.approvedThisYear !== undefined) {
      cards.push(
        <StatCard
          key="approved-year"
          label="Approved (This Year)"
          value={employeeStats.approvedThisYear}
          icon={<CalendarCheck className="h-5 w-5 md:h-6 md:w-6" />}
        />
      );
    }

    if (employeeStats.upcomingApproved !== undefined) {
      cards.push(
        <StatCard
          key="upcoming"
          label="Upcoming Approved"
          value={employeeStats.upcomingApproved}
          icon={<Calendar className="h-5 w-5 md:h-6 md:w-6" />}
        />
      );
    }

    if (employeeStats.totalRemainingDays !== undefined) {
      cards.push(
        <StatCard
          key="remaining"
          label="Total Remaining Days"
          value={employeeStats.totalRemainingDays}
          icon={<CalendarCheck className="h-5 w-5 md:h-6 md:w-6" />}
        />
      );
    }
  } else {
    // Admin variant
    const adminStats = stats as AdminStats;

    if (adminStats.total !== undefined) {
      cards.push(
        <StatCard
          key="total"
          label="Total Requests"
          value={adminStats.total}
          icon={<TrendingUp className="h-5 w-5 md:h-6 md:w-6" />}
        />
      );
    }

    if (adminStats.pending !== undefined) {
      cards.push(
        <StatCard
          key="pending"
          label="Pending"
          value={adminStats.pending}
          icon={<Clock className="h-5 w-5 md:h-6 md:w-6" />}
        />
      );
    }

    if (adminStats.approved !== undefined) {
      cards.push(
        <StatCard
          key="approved"
          label="Approved"
          value={adminStats.approved}
          icon={<CalendarCheck className="h-5 w-5 md:h-6 md:w-6" />}
        />
      );
    }

    if (adminStats.rejected !== undefined) {
      cards.push(
        <StatCard
          key="rejected"
          label="Rejected"
          value={adminStats.rejected}
          icon={<CalendarX className="h-5 w-5 md:h-6 md:w-6" />}
        />
      );
    }
  }

  if (cards.length === 0) return null;

  return (
    <div className={`grid w-full grid-cols-2 gap-3 md:gap-4 ${cards.length === 4 ? "lg:grid-cols-4" : cards.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2"} ${className}`}>
      {cards}
    </div>
  );
}

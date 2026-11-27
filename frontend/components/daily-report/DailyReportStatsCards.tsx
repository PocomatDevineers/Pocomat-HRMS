import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  FileText,
  Send,
  Users,
} from "lucide-react";
import { Card } from "@/components/ui/card";

export interface DailyReportStats {
  total: number;
  submitted: number;
  drafts: number;
  pending: number;
  approved: number;
  needsChanges: number;
}

interface Props {
  stats: DailyReportStats;
  variant: "employee" | "admin";
}

type Tone = "primary" | "amber" | "green" | "red";

const tones: Record<Tone, { icon: string; chip: string; bar: string }> = {
  primary: {
    icon: "bg-primary/10 text-primary",
    chip: "bg-primary/5 text-primary",
    bar: "bg-primary",
  },
  amber: {
    icon: "bg-amber-100 text-amber-700",
    chip: "bg-amber-50 text-amber-700",
    bar: "bg-amber-400",
  },
  green: {
    icon: "bg-secondary text-primary",
    chip: "bg-secondary/60 text-primary",
    bar: "bg-emerald-400",
  },
  red: {
    icon: "bg-destructive/10 text-destructive",
    chip: "bg-destructive/5 text-destructive",
    bar: "bg-destructive/70",
  },
};

function StatTile({
  label,
  value,
  hint,
  icon,
  tone,
}: {
  label: string;
  value: number;
  hint: string;
  icon: React.ReactNode;
  tone: Tone;
}) {
  const t = tones[tone];
  return (
    <Card className="relative overflow-hidden border-border/80 p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className="mt-2 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            {value}
          </p>
          <p className="mt-1 truncate text-xs text-muted-foreground">{hint}</p>
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${t.icon}`}>
          {icon}
        </div>
      </div>
      <div className={`absolute inset-x-0 bottom-0 h-1 opacity-70 ${t.bar}`} />
    </Card>
  );
}

/** Four KPI tiles backed by the report list already loaded on the page. */
export function DailyReportStatsCards({ stats, variant }: Props) {
  const tiles =
    variant === "employee"
      ? [
          {
            key: "total",
            label: "Total reports",
            value: stats.total,
            hint: `${stats.drafts} saved as draft`,
            icon: <FileText className="h-5 w-5" />,
            tone: "primary" as Tone,
          },
          {
            key: "submitted",
            label: "Submitted",
            value: stats.submitted,
            hint: "Shared with reviewers",
            icon: <Send className="h-5 w-5" />,
            tone: "green" as Tone,
          },
          {
            key: "pending",
            label: "Awaiting review",
            value: stats.pending,
            hint: "Waiting for a decision",
            icon: <Clock3 className="h-5 w-5" />,
            tone: "amber" as Tone,
          },
          {
            key: "changes",
            label: "Needs changes",
            value: stats.needsChanges,
            hint: "Ready for your update",
            icon: <AlertTriangle className="h-5 w-5" />,
            tone: "red" as Tone,
          },
        ]
      : [
          {
            key: "total",
            label: "Team reports",
            value: stats.total,
            hint: "Across your scope",
            icon: <Users className="h-5 w-5" />,
            tone: "primary" as Tone,
          },
          {
            key: "pending",
            label: "Pending review",
            value: stats.pending,
            hint: "Need your attention",
            icon: <Clock3 className="h-5 w-5" />,
            tone: "amber" as Tone,
          },
          {
            key: "approved",
            label: "Approved",
            value: stats.approved,
            hint: "Completed reviews",
            icon: <CheckCircle2 className="h-5 w-5" />,
            tone: "green" as Tone,
          },
          {
            key: "changes",
            label: "Needs changes",
            value: stats.needsChanges,
            hint: "Sent back to authors",
            icon: <AlertTriangle className="h-5 w-5" />,
            tone: "red" as Tone,
          },
        ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {tiles.map((tile) => (
        <StatTile
          key={tile.key}
          label={tile.label}
          value={tile.value}
          hint={tile.hint}
          icon={tile.icon}
          tone={tile.tone}
        />
      ))}
    </div>
  );
}

/** Derive KPI numbers from a loaded report page. */
export function statsFromReports(reports: { status: string; reviewStatus: string | null }[]) {
  return {
    total: reports.length,
    drafts: reports.filter((r) => r.status === "draft").length,
    submitted: reports.filter((r) => r.status === "submitted").length,
    pending: reports.filter((r) => r.reviewStatus === "pending").length,
    approved: reports.filter((r) => r.reviewStatus === "approved").length,
    needsChanges: reports.filter((r) => r.reviewStatus === "needs_changes").length,
  };
}

import { Card, CardContent } from "@/components/ui/card";

interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: string;
  className?: string;
}

/**
 * Reusable stat card for displaying metrics.
 * Shows an icon, label, value, and optional trend text.
 * Responsive sizing on icon and typography.
 */
export function StatCard({ label, value, icon, trend, className = "" }: StatCardProps) {
  return (
    <Card className={className}>
      <CardContent className="flex items-center gap-3 p-4 md:gap-4 md:p-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary md:h-12 md:w-12">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs text-muted-foreground md:text-sm">{label}</div>
          <div className="mt-0.5 flex items-baseline gap-2">
            <div className="text-xl font-semibold text-foreground md:text-2xl">{value}</div>
            {trend && (
              <div className="text-xs text-muted-foreground md:text-sm">{trend}</div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Project progress bar component

interface ProjectProgressProps {
  percentage: number;
  label?: string;
  showPercentage?: boolean;
  className?: string;
}

export function ProjectProgress({ percentage, label, showPercentage = true, className = "" }: ProjectProgressProps) {
  const clampedPercentage = Math.min(100, Math.max(0, percentage));

  return (
    <div className={`space-y-1 ${className}`}>
      {(label || showPercentage) && (
        <div className="flex items-center justify-between text-sm">
          {label && <span className="font-medium text-muted-foreground">{label}</span>}
          {showPercentage && <span className="text-sm font-semibold">{clampedPercentage}%</span>}
        </div>
      )}
      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className="h-full rounded-full bg-primary transition-all duration-300"
          style={{ width: `${clampedPercentage}%` }}
        />
      </div>
    </div>
  );
}

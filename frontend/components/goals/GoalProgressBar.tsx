// Goal progress bar component

interface Props {
  progress: number; // 0-100
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
}

const heightClasses = {
  sm: "h-2",
  md: "h-3",
  lg: "h-4",
};

export function GoalProgressBar({ progress, size = "md", showLabel = true }: Props) {
  const percentage = Math.min(100, Math.max(0, progress));
  
  const getColor = () => {
    if (percentage >= 100) return "bg-green-500";
    if (percentage >= 70) return "bg-blue-500";
    if (percentage >= 40) return "bg-yellow-500";
    return "bg-orange-500";
  };

  return (
    <div className="space-y-1.5">
      {showLabel && (
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Progress</span>
          <span className="font-medium">{percentage}%</span>
        </div>
      )}
      <div className={`w-full bg-muted rounded-full overflow-hidden ${heightClasses[size]}`}>
        <div
          className={`${getColor()} transition-all duration-300 ${heightClasses[size]}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

import { FileQuestion } from "lucide-react";

interface EmptyStateProps {
  /**
   * Optional icon to display (defaults to FileQuestion)
   */
  icon?: React.ComponentType<{ className?: string }>;
  /**
   * Main message to display
   */
  message: string;
  /**
   * Optional description or hint
   */
  description?: string;
  /**
   * Optional action button
   */
  action?: React.ReactNode;
  /**
   * Optional className for the container
   */
  className?: string;
}

/**
 * Empty state component for lists, tables, and data views with no results.
 * Mobile-friendly with appropriate sizing and spacing.
 */
export function EmptyState({
  icon: Icon = FileQuestion,
  message,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`flex min-h-70 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/30 px-4 py-8 text-center md:min-h-80 md:gap-4 md:py-12 ${className}`}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted md:h-14 md:w-14">
        <Icon className="h-6 w-6 text-muted-foreground md:h-7 md:w-7" />
      </div>
      <div className="space-y-1.5 md:space-y-2">
        <h3 className="text-base font-semibold text-foreground md:text-lg">{message}</h3>
        {description && (
          <p className="max-w-sm text-sm text-muted-foreground md:text-base">{description}</p>
        )}
      </div>
      {action && <div className="mt-2 md:mt-3">{action}</div>}
    </div>
  );
}

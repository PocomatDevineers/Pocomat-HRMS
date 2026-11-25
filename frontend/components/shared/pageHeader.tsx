interface PageHeaderProps {
  /**
   * Page title
   */
  title: string;
  /**
   * Optional description or subtitle
   */
  description?: string;
  /**
   * Optional action buttons (typically on the right side)
   */
  actions?: React.ReactNode;
  /**
   * Optional breadcrumb or back navigation
   */
  breadcrumb?: React.ReactNode;
  /**
   * Optional className for the container
   */
  className?: string;
}

/**
 * Page header component with title, description, and actions.
 * Responsive layout: stacked on mobile, side-by-side on tablet+.
 */
export function PageHeader({
  title,
  description,
  actions,
  breadcrumb,
  className = "",
}: PageHeaderProps) {
  return (
    <div className={`space-y-3 pb-4 pt-6 md:pb-6 md:pt-8 ${className}`}>
      {breadcrumb && <div className="mb-2">{breadcrumb}</div>}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="space-y-1 md:space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
            {title}
          </h1>
          {description && (
            <p className="text-sm text-muted-foreground md:text-base">{description}</p>
          )}
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap sm:gap-3">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}

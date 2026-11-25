import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getErrorMessage, isForbidden, isNotFound, isUnauthorized } from "@/lib/errorHelpers";

interface ErrorStateProps {
  /**
   * The error object (ApiError, Error, or unknown)
   */
  error: unknown;
  /**
   * Optional retry function
   */
  onRetry?: () => void;
  /**
   * Optional custom message override
   */
  message?: string;
  /**
   * Optional className for the container
   */
  className?: string;
}

/**
 * Error state component with retry button and appropriate messaging.
 * Handles 401, 403, 404, and generic errors.
 * Mobile-friendly with appropriate sizing.
 */
export function ErrorState({ error, onRetry, message, className = "" }: ErrorStateProps) {
  // Don't show error state for 401 (should redirect to login via middleware)
  if (isUnauthorized(error)) {
    return null;
  }

  // Special handling for 403 (permission denied)
  if (isForbidden(error)) {
    return (
      <div
        className={`flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-8 text-center md:min-h-80 md:gap-4 md:py-12 ${className}`}
        role="alert"
        aria-live="assertive"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 md:h-14 md:w-14">
          <AlertCircle className="h-6 w-6 text-destructive md:h-7 md:w-7" />
        </div>
        <div className="space-y-1.5 md:space-y-2">
          <h3 className="text-base font-semibold text-foreground md:text-lg">Permission Denied</h3>
          <p className="max-w-md text-sm text-muted-foreground md:text-base">
            {message || getErrorMessage(error)}
          </p>
        </div>
      </div>
    );
  }

  // Special handling for 404
  if (isNotFound(error)) {
    return (
      <div
        className={`flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/30 px-4 py-8 text-center md:min-h-[320px] md:gap-4 md:py-12 ${className}`}
        role="alert"
        aria-live="assertive"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted md:h-14 md:w-14">
          <AlertCircle className="h-6 w-6 text-muted-foreground md:h-7 md:w-7" />
        </div>
        <div className="space-y-1.5 md:space-y-2">
          <h3 className="text-base font-semibold text-foreground md:text-lg">Not Found</h3>
          <p className="max-w-md text-sm text-muted-foreground md:text-base">
            {message || "The requested resource could not be found."}
          </p>
        </div>
        {onRetry && (
          <Button onClick={onRetry} variant="outline" size="sm" className="mt-2 md:mt-3">
            Go Back
          </Button>
        )}
      </div>
    );
  }

  // Generic error (network, 5xx, etc.)
  return (
    <div
      className={`flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-8 text-center md:min-h-[320px] md:gap-4 md:py-12 ${className}`}
      role="alert"
      aria-live="assertive"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 md:h-14 md:w-14">
        <AlertCircle className="h-6 w-6 text-destructive md:h-7 md:w-7" />
      </div>
      <div className="space-y-1.5 md:space-y-2">
        <h3 className="text-base font-semibold text-foreground md:text-lg">Something Went Wrong</h3>
        <p className="max-w-md text-sm text-muted-foreground md:text-base">
          {message || getErrorMessage(error)}
        </p>
      </div>
      {onRetry && (
        <Button onClick={onRetry} variant="outline" size="sm" className="mt-2 md:mt-3">
          Try Again
        </Button>
      )}
    </div>
  );
}

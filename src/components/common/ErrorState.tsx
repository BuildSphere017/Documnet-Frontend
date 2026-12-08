import { AlertTriangle, RotateCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getApiErrorMessage } from "@/lib/errors"

/**
 * Shown when a query fails, so a network or server error is never
 * mistaken for "no data".
 */
export function ErrorState({
  title = "Couldn't load this data",
  error,
  onRetry,
  retrying,
  compact,
}: {
  title?: string
  error?: unknown
  onRetry?: () => void
  retrying?: boolean
  compact?: boolean
}) {
  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center rounded-2xl border border-destructive/25 bg-destructive/5 px-6 text-center ${
        compact ? "py-8" : "py-16"
      }`}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>

      <h3 className="text-base font-semibold text-foreground">{title}</h3>

      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
        {getApiErrorMessage(error, "Please check your connection and try again.")}
      </p>

      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          className="mt-5"
          onClick={onRetry}
          disabled={retrying}
        >
          <RotateCw
            className={`mr-2 h-3.5 w-3.5 ${retrying ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          {retrying ? "Retrying…" : "Try again"}
        </Button>
      )}
    </div>
  )
}

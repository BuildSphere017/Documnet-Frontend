import { AlertCircle, CheckCircle2, Loader2, RefreshCw } from "lucide-react"

import { cn } from "@/lib/utils"
import type { DocumentStatus } from "@/types"

const STYLES: Record<
  DocumentStatus,
  { label: string; className: string }
> = {
  PROCESSING: {
    label: "Processing",
    className:
      "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  READY: {
    label: "Ready",
    className:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  FAILED: {
    label: "Failed",
    className:
      "border-destructive/30 bg-destructive/10 text-destructive",
  },
}

/**
 * Processing → Ready / Failed indicator. When the document failed and a
 * retry handler is given (admins only), shows an inline Retry button.
 */
export function DocumentStatusBadge({
  status,
  onRetry,
  retrying = false,
  className,
}: {
  status: DocumentStatus
  onRetry?: () => void
  retrying?: boolean
  className?: string
}) {
  const style = STYLES[status] ?? STYLES.READY

  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
          style.className,
        )}
        title={
          status === "PROCESSING"
            ? "Being processed for AI search"
            : status === "FAILED"
              ? "Processing failed: AI search can't read this file yet"
              : "Searchable"
        }
      >
        {status === "PROCESSING" ? (
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
        ) : status === "FAILED" ? (
          <AlertCircle className="h-3 w-3" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        )}
        {style.label}
      </span>

      {status === "FAILED" && onRetry && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onRetry()
          }}
          disabled={retrying}
          className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/10 disabled:opacity-50"
        >
          <RefreshCw
            className={cn("h-3 w-3", retrying && "animate-spin")}
            aria-hidden="true"
          />
          Retry
        </button>
      )}
    </span>
  )
}

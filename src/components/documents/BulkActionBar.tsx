import {
  Download,
  FolderArchive,
  FolderInput,
  Loader2,
  Trash2,
  X,
} from "lucide-react"

import { Button } from "@/components/ui/button"

/**
 * Sticky bar shown while documents are selected. Move and Delete are
 * only rendered when their handlers are given (admins).
 *
 * The selection can span pages; `offPageCount` says how many of the
 * selected documents are not on the current page.
 */
export function BulkActionBar({
  count,
  offPageCount = 0,
  onDownload,
  onMove,
  onDelete,
  onClear,
  downloading,
}: {
  count: number
  offPageCount?: number
  onDownload: () => void
  onMove?: () => void
  onDelete?: () => void
  onClear: () => void
  downloading?: boolean
}) {
  if (count === 0) return null

  return (
    <div
      role="region"
      aria-label="Bulk actions"
      className="sticky bottom-4 z-30 mx-auto mt-4 flex w-fit max-w-full flex-wrap items-center gap-1.5 rounded-xl border border-border bg-popover px-3 py-2 text-popover-foreground shadow-elevated"
    >
      <span className="px-1.5 text-sm font-medium" aria-live="polite">
        {count} selected
        {offPageCount > 0 && (
          <span className="ml-1 font-normal text-muted-foreground">
            ({offPageCount} on other pages)
          </span>
        )}
      </span>

      <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />

      <Button
        size="sm"
        variant="ghost"
        onClick={onDownload}
        disabled={downloading}
        title={
          count > 1
            ? `Download all ${count} selected documents as one ZIP file`
            : undefined
        }
      >
        {downloading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : count > 1 ? (
          <FolderArchive className="h-4 w-4" />
        ) : (
          <Download className="h-4 w-4" />
        )}
        {downloading ? "Preparing ZIP…" : count > 1 ? "Download ZIP" : "Download"}
      </Button>

      {onMove && (
        <Button size="sm" variant="ghost" onClick={onMove}>
          <FolderInput className="h-4 w-4" />
          Move
        </Button>
      )}

      {onDelete && (
        <Button
          size="sm"
          variant="ghost"
          onClick={onDelete}
          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
          Delete
        </Button>
      )}

      <Button
        size="sm"
        variant="ghost"
        onClick={onClear}
        aria-label="Clear selection"
      >
        <X className="h-4 w-4" />
        <span className="hidden sm:inline">Clear</span>
      </Button>
    </div>
  )
}

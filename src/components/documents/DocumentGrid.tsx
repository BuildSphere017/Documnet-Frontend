import { Download, Pin, Star } from "lucide-react"

import { FileTypeIcon } from "@/components/common/FileTypeIcon"
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton"
import { cn, formatBytes, timeAgo } from "@/lib/utils"
import type { DocumentItem } from "@/types"

import { DocumentActionsMenu } from "./DocumentActionsMenu"
import { DocumentStatusBadge } from "./DocumentStatusBadge"
import type { DocumentActions } from "./documentActions"

interface DocumentViewProps {
  docs: DocumentItem[]
  favIds: Set<string>
  selected: Set<string>
  onToggleSelect: (id: string) => void
  actions: DocumentActions
  retryingId?: string | null
  dimmed?: boolean
}

/**
 * Card grid view of documents. Clicking a card opens its detail panel;
 * for keyboards and screen readers the title is the "open" button (the
 * card itself is not a button, as it contains other controls).
 */
export function DocumentGrid({
  docs,
  favIds,
  selected,
  onToggleSelect,
  actions,
  retryingId,
  dimmed,
}: DocumentViewProps) {
  const selecting = selected.size > 0

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3",
        "transition-opacity",
        dimmed && "opacity-60",
      )}
    >
      {docs.map((doc) => {
        const isSelected = selected.has(doc.id)
        const isFav = favIds.has(doc.id)

        return (
          <div
            key={doc.id}
            onClick={() => actions.onOpen(doc)}
            className={cn(
              "group relative flex min-w-0 cursor-pointer flex-col rounded-xl border bg-card p-4 text-card-foreground transition-colors",
              "hover:border-primary/40 hover:bg-muted/30",
              "has-[.doc-open:focus-visible]:ring-2 has-[.doc-open:focus-visible]:ring-ring",
              isSelected
                ? "border-primary bg-primary/5"
                : "border-border",
            )}
          >
            {/* Top row: select · icon · title · favourite · menu */}
            <div className="flex min-w-0 items-start gap-3">
              <div
                className={cn(
                  "absolute left-2 top-2 transition-opacity",
                  selecting || isSelected
                    ? "opacity-100"
                    : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100",
                )}
                onClick={(e) => e.stopPropagation()}
              >
                <Checkbox
                  checked={isSelected}
                  onCheckedChange={() => onToggleSelect(doc.id)}
                  aria-label={`Select ${doc.title}`}
                  className="bg-card"
                />
              </div>

              <FileTypeIcon
                type={doc.fileType}
                className="h-10 w-10 shrink-0"
              />

              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-start gap-1">
                  {doc.isPinned && (
                    <Pin
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-flame"
                      aria-label="Pinned"
                    />
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      actions.onOpen(doc)
                    }}
                    className="doc-open line-clamp-2 min-w-0 break-words rounded-sm text-left text-[15px] font-semibold leading-snug text-foreground focus:outline-none"
                    title={doc.title}
                    aria-label={`Open details for ${doc.title}`}
                  >
                    {doc.title}
                  </button>
                </div>

                <p
                  className="mt-1 truncate text-xs text-muted-foreground"
                  title={doc.fileName}
                >
                  {doc.fileName}
                </p>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  actions.onToggleFavorite(doc)
                }}
                className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-flame"
                aria-label={
                  isFav ? "Remove from favorites" : "Add to favorites"
                }
                aria-pressed={isFav}
              >
                <Star
                  className={cn(
                    "h-4 w-4",
                    isFav && "fill-flame text-flame",
                  )}
                />
              </button>

              <DocumentActionsMenu
                doc={doc}
                actions={actions}
                isFavorite={isFav}
              />
            </div>

            {/* Meta */}
            <div className="mt-3 flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
              {doc.category && (
                <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-muted-foreground">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ background: doc.category.color ?? undefined }}
                  />
                  <span className="truncate">{doc.category.name}</span>
                </span>
              )}

              {doc.status !== "READY" && (
                <DocumentStatusBadge
                  status={doc.status}
                  onRetry={
                    actions.onReprocess
                      ? () => actions.onReprocess?.(doc)
                      : undefined
                  }
                  retrying={retryingId === doc.id}
                />
              )}
            </div>

            {/* Footer */}
            <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-xs text-muted-foreground">
              <span className="truncate">
                {formatBytes(doc.size)} · {timeAgo(doc.createdAt)}
              </span>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  actions.onDownload(doc)
                }}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 font-medium text-primary transition-opacity hover:bg-primary/10",
                  "opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100",
                )}
                aria-label={`Download ${doc.title}`}
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** Placeholder matching the grid layout while documents load. */
export function DocumentGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-start gap-3">
            <Skeleton className="h-10 w-10 rounded-lg" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
          <Skeleton className="mt-4 h-5 w-24 rounded-full" />
          <Skeleton className="mt-4 h-3 w-1/3" />
        </div>
      ))}
    </div>
  )
}

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  Pin,
} from "lucide-react"

import { FileTypeIcon } from "@/components/common/FileTypeIcon"
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton"
import { cn, formatBytes, formatDate, timeAgo } from "@/lib/utils"
import type { DocumentSortKey } from "@/services/document.service"
import type { DocumentItem } from "@/types"

import { DocumentActionsMenu } from "./DocumentActionsMenu"
import { DocumentStatusBadge } from "./DocumentStatusBadge"
import type { DocumentActions } from "./documentActions"
import {
  docKindLabel,
  formatAmount,
  formatDocDate,
  hasKeyFields,
} from "./keyFields"

type SortKey = Extract<
  DocumentSortKey,
  | "title"
  | "category"
  | "folder"
  | "size"
  | "uploadedBy"
  | "createdAt"
  | "status"
  | "partyName"
  | "documentDate"
  | "amount"
>

type SortDir = "asc" | "desc"

export type DocumentTableSort = { key: DocumentSortKey; dir: SortDir } | null

/** Numbers and dates start newest/largest first; text starts A→Z. */
const startsDescending = (key: SortKey) =>
  key === "createdAt" ||
  key === "size" ||
  key === "documentDate" ||
  key === "amount"

/**
 * Table view of documents with sortable columns.
 *
 * Sorting is done by the API across the whole library: clicking a
 * header calls `onSortChange`, and the page refetches in that order.
 * Clicking cycles: first direction → opposite direction → default order.
 */
export function DocumentTable({
  docs,
  sort,
  onSortChange,
  favIds,
  selected,
  onToggleSelect,
  onToggleSelectAll,
  actions,
  folderNames,
  retryingId,
  dimmed,
}: {
  docs: DocumentItem[]
  sort: DocumentTableSort
  onSortChange: (sort: DocumentTableSort) => void
  favIds: Set<string>
  selected: Set<string>
  onToggleSelect: (id: string) => void
  onToggleSelectAll: () => void
  actions: DocumentActions
  folderNames: Map<string, string>
  retryingId?: string | null
  dimmed?: boolean
}) {
  const folderLabel = (doc: DocumentItem) =>
    doc.folderId ? folderNames.get(doc.folderId) ?? "" : ""

  const rows = docs

  // Key-field columns (party / date / amount) only appear when at least
  // one document on this page has them, so libraries without extracted
  // fields keep the simpler table.
  const showKeyColumns = docs.some(hasKeyFields)

  const toggleSort = (key: SortKey) => {
    const first: SortDir = startsDescending(key) ? "desc" : "asc"
    if (sort?.key !== key) return onSortChange({ key, dir: first })
    if (sort.dir === first)
      return onSortChange({ key, dir: first === "asc" ? "desc" : "asc" })
    onSortChange(null)
  }

  const allSelected = docs.length > 0 && docs.every((d) => selected.has(d.id))
  const someSelected = !allSelected && docs.some((d) => selected.has(d.id))

  const header = (k: SortKey, label: string, className?: string) => (
    <SortHeader sort={sort} k={k} onSort={toggleSort} className={className}>
      {label}
    </SortHeader>
  )

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-card transition-opacity",
        dimmed && "opacity-60",
      )}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="w-10 px-3 py-2.5">
                <Checkbox
                  checked={
                    allSelected ? true : someSelected ? "indeterminate" : false
                  }
                  onCheckedChange={onToggleSelectAll}
                  aria-label="Select all documents on this page"
                />
              </th>
              {header("title", "Name", "min-w-[18rem]")}
              {header("category", "Category", "hidden md:table-cell")}
              {header("folder", "Folder", "hidden min-[1700px]:table-cell")}
              {header("size", "Size", "hidden xl:table-cell")}
              {showKeyColumns &&
                header("partyName", "Party", "hidden xl:table-cell")}
              {showKeyColumns && (
                <th
                  scope="col"
                  className="hidden px-3 py-2.5 text-left font-medium min-[1700px]:table-cell"
                >
                  Ref no.
                </th>
              )}
              {showKeyColumns &&
                header("documentDate", "Doc date", "hidden xl:table-cell")}
              {showKeyColumns &&
                header("amount", "Amount", "hidden xl:table-cell text-right")}
              {header("uploadedBy", "Uploaded by", "hidden min-[1700px]:table-cell")}
              {header("createdAt", "Added", "hidden md:table-cell")}
              {header("status", "Status", "hidden sm:table-cell")}
              <th scope="col" className="w-20 px-3 py-2.5">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>

          <tbody>
            {rows.map((doc) => {
              const isSelected = selected.has(doc.id)
              const isFav = favIds.has(doc.id)

              return (
                <tr
                  key={doc.id}
                  onClick={() => actions.onOpen(doc)}
                  className={cn(
                    "group cursor-pointer border-b border-border last:border-0 transition-colors hover:bg-muted/40",
                    isSelected && "bg-primary/5 hover:bg-primary/10",
                  )}
                >
                  <td
                    className="px-3 py-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => onToggleSelect(doc.id)}
                      aria-label={`Select ${doc.title}`}
                    />
                  </td>

                  <td className="min-w-[18rem] px-3 py-2.5">
                    <div className="flex min-w-0 items-center gap-3">
                      <FileTypeIcon
                        type={doc.fileType}
                        className="h-8 w-8 shrink-0"
                      />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            actions.onOpen(doc)
                          }}
                          className="flex max-w-full items-center gap-1 text-left font-medium hover:underline focus:outline-none focus-visible:underline"
                        >
                          {doc.isPinned && (
                            <Pin
                              className="h-3.5 w-3.5 shrink-0 text-flame"
                              aria-label="Pinned"
                            />
                          )}
                          <span className="line-clamp-2 break-words" title={doc.title}>
                            {doc.title}
                          </span>
                        </button>
                        <p
                          className="truncate text-xs text-muted-foreground"
                          title={doc.fileName}
                        >
                          {doc.fileName}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="hidden px-3 py-2.5 md:table-cell">
                    {doc.category ? (
                      <span className="inline-flex max-w-[12rem] items-center gap-1.5 text-muted-foreground">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{
                            background: doc.category.color ?? undefined,
                          }}
                        />
                        <span className="truncate">{doc.category.name}</span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground/60">—</span>
                    )}
                  </td>

                  <td className="hidden max-w-[10rem] truncate px-3 py-2.5 text-muted-foreground min-[1700px]:table-cell">
                    {folderLabel(doc) || (
                      <span className="text-muted-foreground/60">
                        {doc.folderId ? "…" : "—"}
                      </span>
                    )}
                  </td>

                  <td className="hidden whitespace-nowrap px-3 py-2.5 text-muted-foreground xl:table-cell">
                    {formatBytes(doc.size)}
                  </td>

                  {showKeyColumns && (
                    <>
                      <td
                        className="hidden max-w-[12rem] px-3 py-2.5 xl:table-cell"
                        title={doc.partyName ?? undefined}
                      >
                        {doc.partyName ? (
                          <span className="block truncate">{doc.partyName}</span>
                        ) : (
                          <span className="text-muted-foreground/60">—</span>
                        )}
                        {doc.docKind && doc.docKind !== "OTHER" && (
                          <span className="block truncate text-xs text-muted-foreground">
                            {docKindLabel(doc.docKind)}
                          </span>
                        )}
                      </td>

                      <td
                        className="hidden max-w-[10rem] truncate px-3 py-2.5 font-mono text-xs text-muted-foreground min-[1700px]:table-cell"
                        title={doc.referenceNumber ?? undefined}
                      >
                        {doc.referenceNumber ?? (
                          <span className="font-sans text-muted-foreground/60">—</span>
                        )}
                      </td>

                      <td className="hidden whitespace-nowrap px-3 py-2.5 text-muted-foreground xl:table-cell">
                        {formatDocDate(doc.documentDate) ?? (
                          <span className="text-muted-foreground/60">—</span>
                        )}
                      </td>

                      <td className="hidden whitespace-nowrap px-3 py-2.5 text-right tabular-nums xl:table-cell">
                        {formatAmount(doc.amount, doc.currency) ?? (
                          <span className="text-muted-foreground/60">—</span>
                        )}
                      </td>
                    </>
                  )}

                  <td className="hidden max-w-[10rem] truncate px-3 py-2.5 text-muted-foreground min-[1700px]:table-cell">
                    {doc.uploadedBy?.fullName ?? "—"}
                  </td>

                  <td
                    className="hidden whitespace-nowrap px-3 py-2.5 text-muted-foreground md:table-cell"
                    title={formatDate(doc.createdAt)}
                  >
                    {timeAgo(doc.createdAt)}
                  </td>

                  <td className="hidden px-3 py-2.5 sm:table-cell">
                    <DocumentStatusBadge
                      status={doc.status}
                      onRetry={
                        actions.onReprocess
                          ? () => actions.onReprocess?.(doc)
                          : undefined
                      }
                      retrying={retryingId === doc.id}
                    />
                  </td>

                  <td
                    className="px-2 py-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-end gap-0.5">
                      <button
                        type="button"
                        onClick={() => actions.onDownload(doc)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-opacity hover:bg-muted hover:text-foreground sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                        aria-label={`Download ${doc.title}`}
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      <DocumentActionsMenu
                        doc={doc}
                        actions={actions}
                        isFavorite={isFav}
                      />
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function SortHeader({
  sort,
  k,
  onSort,
  children,
  className,
}: {
  sort: DocumentTableSort
  k: SortKey
  onSort: (k: SortKey) => void
  children: React.ReactNode
  className?: string
}) {
  const active = sort?.key === k
  const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown

  return (
    <th
      scope="col"
      aria-sort={
        active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"
      }
      className={cn("px-3 py-2.5 text-left font-medium", className)}
    >
      <button
        type="button"
        onClick={() => onSort(k)}
        className={cn(
          "-mx-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 transition-colors hover:text-foreground",
          active && "text-foreground",
        )}
      >
        {children}
        <Icon
          className={cn("h-3.5 w-3.5", !active && "opacity-40")}
          aria-hidden="true"
        />
      </button>
    </th>
  )
}

/** Placeholder matching the table layout while documents load. */
export function DocumentTableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="h-10 border-b border-border bg-muted/40" />
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 border-b border-border px-3 py-3 last:border-0"
        >
          <Skeleton className="h-4 w-4 rounded" />
          <Skeleton className="h-8 w-8 rounded-lg" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="hidden h-3 w-20 md:block" />
          <Skeleton className="hidden h-3 w-14 sm:block" />
          <Skeleton className="hidden h-5 w-16 rounded-full sm:block" />
        </div>
      ))}
    </div>
  )
}

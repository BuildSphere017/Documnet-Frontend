import { Loader2, AlertCircle } from "lucide-react"

import { FileTypeIcon } from "@/components/common/FileTypeIcon"
import { formatBytes, timeAgo } from "@/lib/utils"
import type { DocumentItem } from "@/types"

/** Dashboard document list: click a row to preview it. */
export function DocumentRows({
  docs,
  onOpen,
}: {
  docs: DocumentItem[]
  onOpen: (doc: DocumentItem) => void
}) {
  return (
    <ul className="divide-y divide-border/60">
      {docs.map((doc) => (
        <li key={doc.id}>
          <button
            type="button"
            onClick={() => onOpen(doc)}
            className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <FileTypeIcon type={doc.fileType} className="h-9 w-9 shrink-0 rounded-lg" />

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{doc.title}</p>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {[doc.category?.name, doc.uploadedBy?.fullName, doc.size ? formatBytes(Number(doc.size)) : null]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>

            <StatusOrTime doc={doc} />
          </button>
        </li>
      ))}
    </ul>
  )
}

function StatusOrTime({ doc }: { doc: DocumentItem }) {
  if (doc.status === "PROCESSING") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
        Processing
      </span>
    )
  }

  if (doc.status === "FAILED") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive">
        <AlertCircle className="h-3 w-3" aria-hidden="true" />
        Failed
      </span>
    )
  }

  return <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(doc.createdAt)}</span>
}

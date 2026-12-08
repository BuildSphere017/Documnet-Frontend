import { AlertTriangle } from "lucide-react"

import { useDocuments } from "@/hooks/useDocuments"
import type { DocumentItem } from "@/types"

import { SectionCard, SectionLink } from "./SectionCard"
import { DocumentRows } from "./DocumentRows"

const SHOWN = 5

/**
 * Documents that are still processing or failed, across the whole
 * library, so uploaders know when a file isn't searchable yet.
 * Hidden when everything is ready.
 */
export function NeedsAttention({ onOpen }: { onOpen: (doc: DocumentItem) => void }) {
  const failedQuery = useDocuments({ status: "FAILED", page: 1, pageSize: SHOWN })
  const processingQuery = useDocuments({ status: "PROCESSING", page: 1, pageSize: SHOWN })

  const failedTotal = failedQuery.data?.total ?? 0
  const processingTotal = processingQuery.data?.total ?? 0

  if (failedTotal + processingTotal === 0) return null

  // Failed first: they need action; processing ones will finish by themselves.
  const docs = [
    ...(failedQuery.data?.items ?? []),
    ...(processingQuery.data?.items ?? []),
  ].slice(0, SHOWN)

  const title = failedTotal
    ? `Needs attention · ${failedTotal} failed`
    : `Processing · ${processingTotal}`

  const link = failedTotal
    ? "/documents?status=FAILED"
    : "/documents?status=PROCESSING"

  return (
    <SectionCard
      title={title}
      icon={AlertTriangle}
      action={<SectionLink to={link}>View all</SectionLink>}
      className={failedTotal ? "border-destructive/30" : undefined}
    >
      <DocumentRows docs={docs} onOpen={onOpen} />
      <p className="px-2 pb-1 pt-2 text-xs text-muted-foreground">
        {failedTotal
          ? `Failed files aren't searchable. Re-process them from the Documents page.${
              processingTotal ? ` ${processingTotal} more still processing.` : ""
            }`
          : "These files become searchable when processing finishes."}
      </p>
    </SectionCard>
  )
}

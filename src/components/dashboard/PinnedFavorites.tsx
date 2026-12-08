import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Pin, Star } from "lucide-react"

import { api } from "@/lib/api"
import { useFavorites } from "@/hooks/useFavorites"
import { Skeleton } from "@/components/ui/skeleton"
import { ErrorState } from "@/components/common/ErrorState"
import { cn } from "@/lib/utils"
import type { DocumentItem, Paginated } from "@/types"

import { SectionCard, SectionEmpty, SectionLink } from "./SectionCard"
import { DocumentRows } from "./DocumentRows"

const LIMIT = 5

/** Pinned documents (API supports ?pinned=true) — shares the "documents" cache key prefix. */
function usePinnedDocuments() {
  return useQuery({
    queryKey: ["documents", "dashboard-pinned"],
    queryFn: async () => {
      const { data } = await api.get<Paginated<DocumentItem>>("/documents", {
        params: { pinned: "true", page: 1, pageSize: LIMIT },
      })
      return data.items
    },
    staleTime: 60_000,
  })
}

type Tab = "pinned" | "favorites"

export function PinnedFavorites({ onOpen }: { onOpen: (doc: DocumentItem) => void }) {
  const [tab, setTab] = useState<Tab>("pinned")
  const pinned = usePinnedDocuments()
  const favorites = useFavorites()

  const active = tab === "pinned" ? pinned : favorites
  const docs = (active.data ?? []).slice(0, LIMIT)

  return (
    <SectionCard
      title="Quick access"
      icon={tab === "pinned" ? Pin : Star}
      action={
        <div role="tablist" aria-label="Quick access" className="flex rounded-lg bg-muted p-0.5">
          {(["pinned", "favorites"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                tab === t ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t}
            </button>
          ))}
        </div>
      }
    >
      <div role="tabpanel">
        {active.isLoading ? (
          <RowsSkeleton />
        ) : active.isError ? (
          <ErrorState compact error={active.error} onRetry={() => active.refetch()} retrying={active.isFetching} />
        ) : docs.length === 0 ? (
          <SectionEmpty
            icon={tab === "pinned" ? Pin : Star}
            text={tab === "pinned" ? "No pinned documents yet." : "Star documents to keep them here."}
          />
        ) : (
          <>
            <DocumentRows docs={docs} onOpen={onOpen} />
            {tab === "favorites" && (favorites.data?.length ?? 0) > LIMIT && (
              <div className="px-2 pb-1 pt-2">
                <SectionLink to="/favorites">View all favorites</SectionLink>
              </div>
            )}
          </>
        )}
      </div>
    </SectionCard>
  )
}

export function RowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-1 p-1" aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-1 py-2">
          <Skeleton className="h-9 w-9 rounded-lg" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  )
}

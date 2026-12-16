import { lazy, Suspense, useState } from "react"
import { FileText, Upload } from "lucide-react"

import { useDashboard } from "@/hooks/useDashboard"
import { downloadDocument } from "@/hooks/useDocuments"
import { useAuth } from "@/context/AuthContext"
import { ErrorState } from "@/components/common/ErrorState"
import { PreviewModal } from "@/components/common/PreviewModal"
import type { DocumentItem } from "@/types"

import { DashboardSearch } from "@/components/dashboard/DashboardSearch"
import { QuickActions } from "@/components/dashboard/QuickActions"
import { useCanUpload } from "@/components/dashboard/useCanUpload"
import { StatTiles } from "@/components/dashboard/StatTiles"
import { SectionCard, SectionEmpty, SectionLink } from "@/components/dashboard/SectionCard"
import { DocumentRows } from "@/components/dashboard/DocumentRows"
import { PinnedFavorites } from "@/components/dashboard/PinnedFavorites"
import { NeedsAttention } from "@/components/dashboard/NeedsAttention"
import { RecentActivity } from "@/components/dashboard/RecentActivity"
import { DashboardSkeleton } from "@/components/dashboard/DashboardSkeleton"
import { Skeleton } from "@/components/ui/skeleton"

// recharts is large and only this card uses it on the dashboard: load it
// after the rest of the page.
const StorageCard = lazy(() =>
  import("@/components/dashboard/StorageCard").then((m) => ({
    default: m.StorageCard,
  })),
)

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return "Good morning"
  if (hour < 17) return "Good afternoon"
  return "Good evening"
}

const todayLabel = () =>
  new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })

/**
 * Search-first home page: find or ask, quick actions, then the
 * documents people work with daily. Heavy charts live on /analytics.
 */
export default function DashboardPage() {
  const { user, hasRole } = useAuth()
  const canUpload = useCanUpload()
  const canSeeStats = hasRole("ADMIN", "MANAGER")

  const { data, isLoading, isError, error, refetch, isFetching } = useDashboard()

  const [preview, setPreview] = useState<DocumentItem | null>(null)

  if (isLoading && !data) {
    return <DashboardSkeleton showStats={canSeeStats} />
  }

  // A failed request must not crash the page: show a retry instead
  if (!data) {
    return (
      <ErrorState
        title="Couldn't load the dashboard"
        error={isError ? error : undefined}
        onRetry={() => refetch()}
        retrying={isFetching}
      />
    )
  }

  const { stats, storageTrend, recentUploads, recentActivity } = data
  const firstName = user?.fullName?.split(" ")[0] || "there"

  return (
    <div className="min-w-0 space-y-6">
      {/* Greeting + search */}
      <section className="space-y-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">
            {getGreeting()}, {firstName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{todayLabel()}</p>
        </div>

        <DashboardSearch />
        <QuickActions />
      </section>

      {/* Refetch failed but we still have older data */}
      {isError && (
        <p role="status" className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-200">
          Showing saved data. Couldn't refresh the dashboard just now.{" "}
          <button type="button" className="font-medium underline" onClick={() => refetch()}>
            Try again
          </button>
        </p>
      )}

      {canSeeStats && <StatTiles stats={stats} />}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Main column */}
        <div className="min-w-0 space-y-4 lg:col-span-2">
          {(canUpload || canSeeStats) && <NeedsAttention onOpen={setPreview} />}

          <SectionCard
            title="Recent documents"
            icon={FileText}
            action={<SectionLink to="/documents">View all</SectionLink>}
          >
            {recentUploads.length === 0 ? (
              <SectionEmpty
                icon={Upload}
                text="No documents yet."
                action={
                  canUpload ? (
                    <SectionLink to="/documents?upload=1">Upload your first document</SectionLink>
                  ) : undefined
                }
              />
            ) : (
              <DocumentRows docs={recentUploads.slice(0, 6)} onOpen={setPreview} />
            )}
          </SectionCard>

          <RecentActivity items={recentActivity} showViewAll={canSeeStats} />
        </div>

        {/* Side column */}
        <div className="min-w-0 space-y-4">
          <PinnedFavorites onOpen={setPreview} />
          {canSeeStats && (
            <Suspense
              fallback={
                <Skeleton
                  className="h-56 rounded-xl"
                  aria-busy="true"
                  aria-label="Loading storage"
                />
              }
            >
              <StorageCard stats={stats} trend={storageTrend ?? []} />
            </Suspense>
          )}
        </div>
      </div>

      <PreviewModal
        docId={preview?.id ?? null}
        docTitle={preview?.title}
        fileType={preview?.fileType}
        onClose={() => setPreview(null)}
        onDownload={
          preview
            ? () => {
                downloadDocument(preview.id)
                setPreview(null)
              }
            : undefined
        }
      />
    </div>
  )
}

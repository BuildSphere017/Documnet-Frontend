import { FileText, Users, Download, Sparkles, type LucideIcon } from "lucide-react"

import type { DashboardOverview } from "@/types"

interface Tile {
  label: string
  value: number
  sub: string
  icon: LucideIcon
}

/** Compact KPI row for admins and managers. */
export function StatTiles({ stats }: { stats: DashboardOverview["stats"] }) {
  const fmt = (n: number) => n.toLocaleString()

  const tiles: Tile[] = [
    {
      label: "Documents",
      value: stats.totalDocuments,
      sub: `${fmt(stats.uploadsToday)} uploaded today`,
      icon: FileText,
    },
    {
      label: "Active users today",
      value: stats.activeUsersToday ?? 0,
      sub: `of ${fmt(stats.totalUsers)} users`,
      icon: Users,
    },
    {
      label: "Downloads today",
      value: stats.downloadsToday,
      sub: "files downloaded",
      icon: Download,
    },
    {
      label: "AI searches today",
      value: stats.aiSearchesToday,
      sub: "questions asked",
      icon: Sparkles,
    },
  ]

  return (
    <section aria-label="Key figures" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.label} className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-medium text-muted-foreground">{t.label}</p>
            <t.icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-foreground">
            {fmt(t.value)}
          </p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{t.sub}</p>
        </div>
      ))}
    </section>
  )
}

import { HardDrive } from "lucide-react"
import { ResponsiveContainer, AreaChart, Area, XAxis, Tooltip as RTooltip } from "recharts"

import { formatBytes } from "@/lib/utils"
import type { DashboardOverview } from "@/types"

import { SectionCard, SectionLink } from "./SectionCard"

/** Storage usage with a small trend line. Full charts live on /analytics. */
export function StorageCard({
  stats,
  trend,
}: {
  stats: DashboardOverview["stats"]
  trend: DashboardOverview["storageTrend"]
}) {
  const limit = stats.storageLimit || 0
  const pct = limit > 0 ? Math.min(100, Math.round((stats.storageUsed / limit) * 100)) : null

  return (
    <SectionCard title="Storage" icon={HardDrive} action={<SectionLink to="/analytics">Analytics</SectionLink>}>
      <div className="px-2 pt-1">
        <p className="text-sm text-foreground">
          <span className="text-lg font-semibold tabular-nums">{formatBytes(stats.storageUsed)}</span>
          {limit > 0 && <span className="text-muted-foreground"> of {formatBytes(limit)}</span>}
        </p>

        {pct !== null && (
          <div
            role="progressbar"
            aria-label="Storage used"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
          >
            <div
              className={pct > 85 ? "h-full rounded-full bg-destructive" : "h-full rounded-full bg-primary"}
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
      </div>

      {trend.length > 1 && (
        <div className="mt-2 h-24 w-full text-primary">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend} margin={{ left: 8, right: 8, top: 6, bottom: 0 }}>
              <XAxis dataKey="date" hide />
              <RTooltip
                cursor={{ stroke: "hsl(var(--border))" }}
                contentStyle={{
                  background: "hsl(var(--popover))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 8,
                  fontSize: 12,
                  color: "hsl(var(--popover-foreground))",
                }}
                formatter={(v: number) => [formatBytes(v), "Storage"]}
              />
              <Area
                type="monotone"
                dataKey="bytes"
                stroke="currentColor"
                strokeWidth={2}
                fill="currentColor"
                fillOpacity={0.1}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </SectionCard>
  )
}

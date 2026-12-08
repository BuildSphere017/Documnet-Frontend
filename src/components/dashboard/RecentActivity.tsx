import { Activity as ActivityIcon } from "lucide-react"

import { ActivityBadge } from "@/components/activity/ActivityBadge"
import { timeAgo } from "@/lib/utils"
import type { ActivityLog } from "@/types"

import { SectionCard, SectionEmpty, SectionLink } from "./SectionCard"

export function RecentActivity({ items, showViewAll }: { items: ActivityLog[]; showViewAll: boolean }) {
  return (
    <SectionCard
      title="Recent activity"
      icon={ActivityIcon}
      action={showViewAll ? <SectionLink to="/activity">View all</SectionLink> : undefined}
    >
      {items.length === 0 ? (
        <SectionEmpty icon={ActivityIcon} text="No activity yet." />
      ) : (
        <ul className="divide-y divide-border/60">
          {items.slice(0, 6).map((a) => (
            <li key={a.id} className="flex items-start gap-3 px-2 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  <span className="font-medium text-foreground">{a.actorName}</span>
                  <ActivityBadge action={a.action} />
                </p>
                {a.targetTitle && (
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">{a.targetTitle}</p>
                )}
              </div>
              <time dateTime={a.createdAt} className="shrink-0 text-xs text-muted-foreground">
                {timeAgo(a.createdAt)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  )
}

import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"
import { Link } from "react-router-dom"

import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

/** Plain card with a titled header row, used by every dashboard section. */
export function SectionCard({
  title,
  icon: Icon,
  action,
  children,
  className,
}: {
  title: string
  icon?: LucideIcon
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <Card className={cn("overflow-hidden rounded-xl border-border bg-card shadow-sm", className)}>
      <div className="flex min-h-[3.25rem] items-center justify-between gap-2 border-b border-border px-4 py-2.5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          {Icon && <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />}
          {title}
        </h2>
        {action}
      </div>
      <div className="p-2">{children}</div>
    </Card>
  )
}

/** Small "View all" style link for section headers. */
export function SectionLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </Link>
  )
}

/** Compact empty message used inside dashboard sections. */
export function SectionEmpty({ icon: Icon, text, action }: { icon: LucideIcon; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-8 text-center">
      <Icon className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
      <p className="text-sm text-muted-foreground">{text}</p>
      {action}
    </div>
  )
}

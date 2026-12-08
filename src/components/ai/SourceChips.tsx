import { FileText } from "lucide-react"
import type { AiCitation } from "@/services/ai.service"
import { cn } from "@/lib/utils"

/**
 * Clickable source chips under an AI answer. Each chip opens the cited
 * document; hovering shows the quoted passage.
 */
export function SourceChips({
  citations,
  onOpen,
  compact = false,
}: {
  citations: AiCitation[]
  onOpen: (citation: AiCitation) => void
  compact?: boolean
}) {
  if (!citations.length) return null

  return (
    <div className="mt-3 border-t border-border/60 pt-2.5">
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        Sources
      </p>

      <ul className="flex flex-wrap gap-1.5">
        {citations.map((c) => {
          const label = `${c.title}${c.page ? `, p.${c.page}` : ""}`
          const tooltip = c.snippet ? `${label}\n\n“${c.snippet.trim()}”` : label

          return (
            <li key={`${c.ref}-${c.documentId}`} className="min-w-0 max-w-full">
              <button
                type="button"
                onClick={() => onOpen(c)}
                title={tooltip}
                aria-label={`Open source ${c.ref}: ${label}`}
                className={cn(
                  "group inline-flex max-w-full items-center gap-1.5 rounded-full border border-border bg-background/80 text-left",
                  "text-foreground transition-colors hover:border-primary/50 hover:bg-primary/5",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
                )}
              >
                <span className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-primary/10 px-1 text-[10px] font-semibold tabular-nums text-primary">
                  {c.ref}
                </span>
                <FileText className="h-3 w-3 shrink-0 text-muted-foreground group-hover:text-primary" />
                <span className="truncate">{label}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

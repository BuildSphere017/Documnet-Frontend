import { Fragment, type ReactNode } from "react"
import type { AiCitation } from "@/services/ai.service"
import { cn } from "@/lib/utils"
import { CITATION_RE, parseCitationRefs } from "./citations"
import { splitBold } from "./answerFormat"

/**
 * Plain-text answer (never HTML) with [n] markers turned into clickable
 * source chips and **bold** shown as bold. Line breaks are kept; "- "
 * lines read as bullets.
 */
export function AnswerText({
  text,
  citations,
  onOpenCitation,
  streaming = false,
  compact = false,
}: {
  text: string
  citations: AiCitation[]
  onOpenCitation: (citation: AiCitation) => void
  streaming?: boolean
  compact?: boolean
}) {
  const byRef = new Map(citations.map((c) => [c.ref, c]))
  let key = 0

  /** Plain text with known [n] markers turned into source chips. */
  const withCitations = (segment: string): ReactNode[] => {
    const parts: ReactNode[] = []
    let last = 0

    for (const match of segment.matchAll(CITATION_RE)) {
      const index = match.index ?? 0
      const refs = parseCitationRefs(match[1])
      const known = refs.filter((r) => byRef.has(r))

      // Unknown numbers (e.g. "[2024]" or a ref with no source) stay as text.
      if (!known.length) continue

      if (index > last) parts.push(<Fragment key={key++}>{segment.slice(last, index)}</Fragment>)

      parts.push(
        <span key={key++} className="whitespace-nowrap">
          {known.map((ref) => {
            const c = byRef.get(ref)!
            const label = `${c.title}${c.page ? `, page ${c.page}` : ""}`
            return (
              <button
                key={ref}
                type="button"
                onClick={() => onOpenCitation(c)}
                title={c.snippet ? `${label}\n\n“${c.snippet.trim().slice(0, 300)}”` : label}
                aria-label={`Source ${ref}: ${label}`}
                className={cn(
                  "mx-0.5 inline-flex h-[1.15rem] min-w-[1.15rem] -translate-y-0.5 items-center justify-center rounded-full",
                  "bg-primary/10 px-1 align-baseline text-[10px] font-semibold tabular-nums text-primary",
                  "transition-colors hover:bg-primary hover:text-primary-foreground",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                )}
              >
                {ref}
              </button>
            )
          })}
        </span>,
      )

      last = index + match[0].length
    }

    if (last < segment.length) parts.push(<Fragment key={key++}>{segment.slice(last)}</Fragment>)

    return parts
  }

  const nodes: ReactNode[] = splitBold(text).map((run) =>
    run.bold ? (
      <strong key={key++} className="font-semibold">
        {withCitations(run.text)}
      </strong>
    ) : (
      <Fragment key={key++}>{withCitations(run.text)}</Fragment>
    ),
  )

  return (
    <p
      className={cn(
        "whitespace-pre-wrap break-words",
        compact ? "text-sm leading-relaxed" : "text-[0.9375rem] leading-7",
      )}
    >
      {nodes}
      {streaming && (
        <span
          aria-hidden
          className="ml-0.5 inline-block h-[1em] w-[0.45em] translate-y-[0.15em] animate-pulse rounded-sm bg-primary/60"
        />
      )}
    </p>
  )
}

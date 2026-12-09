import { Badge } from "@/components/ui/badge"

export type Relevance = "best" | "strong" | "related"

const RELEVANCE: Record<Relevance, { label: string; variant: "success" | "secondary" | "muted" }> = {
  best: { label: "Best match", variant: "success" },
  strong: { label: "Strong match", variant: "secondary" },
  related: { label: "Related", variant: "muted" },
}

const REASON_LABEL: Record<string, string> = {
  name: "name",
  details: "key details",
  text: "text",
  meaning: "meaning",
}

/** Older API responses only had a confidence number. */
function tierFromConfidence(confidence: number): Relevance {
  if (confidence >= 0.8) return "best"
  if (confidence >= 0.45) return "strong"
  return "related"
}

/**
 * How strongly a result matches (relative to the best result) and why
 * ("Matched by name · text · meaning") — instead of a misleading percentage.
 */
export function MatchBadges({
  relevance,
  reasons,
  confidence,
}: {
  relevance?: Relevance
  reasons?: string[]
  confidence: number
}) {
  const tier = RELEVANCE[relevance ?? tierFromConfidence(confidence)]
  const why = (reasons ?? []).map((reason) => REASON_LABEL[reason]).filter(Boolean)

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
      <Badge variant={tier.variant}>{tier.label}</Badge>
      {why.length > 0 && (
        <span className="text-xs text-muted-foreground">Matched by {why.join(" · ")}</span>
      )}
    </div>
  )
}

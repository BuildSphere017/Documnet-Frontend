/** Matches citation markers like [1], [2, 3] or [1-2]. */
export const CITATION_RE = /\[(\d{1,2}(?:\s*[,–-]\s*\d{1,2})*)\]/g

/** Expand "1, 3" / "2-4" into [1, 3] / [2, 3, 4] (capped to avoid silly ranges). */
export function parseCitationRefs(inner: string): number[] {
  const refs: number[] = []
  for (const part of inner.split(",")) {
    const range = part.split(/[–-]/).map((n) => Number.parseInt(n.trim(), 10))
    if (range.length === 2 && range.every(Number.isFinite) && range[1] >= range[0] && range[1] - range[0] <= 10) {
      for (let n = range[0]; n <= range[1]; n++) refs.push(n)
    } else if (Number.isFinite(range[0])) {
      refs.push(range[0])
    }
  }
  return [...new Set(refs)]
}

/** PDF viewer URL fragment that opens at a page and searches a short phrase. */
export function pdfViewerHash(page?: number | null, highlight?: string): string {
  const parts: string[] = []
  if (page && page > 0) parts.push(`page=${Math.floor(page)}`)
  const phrase = highlight
    ?.replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .slice(0, 6)
    .join(" ")
  if (phrase && phrase.length >= 4) parts.push(`search=${encodeURIComponent(phrase)}`)
  return parts.length ? `#${parts.join("&")}` : ""
}

/**
 * Sources to list under an answer: only those the answer cites with [n]
 * markers. When a finished answer cites none (e.g. a "found N documents"
 * list), every source is kept. While streaming, only those cited so far.
 */
export function citedSources<T extends { ref: number }>(
  text: string,
  citations: T[],
  finished = true,
): T[] {
  const known = new Set(citations.map((c) => c.ref))
  const cited = new Set<number>()
  for (const match of text.matchAll(CITATION_RE)) {
    for (const ref of parseCitationRefs(match[1])) {
      if (known.has(ref)) cited.add(ref)
    }
  }
  if (cited.size === 0) return finished ? citations : []
  return citations.filter((c) => cited.has(c.ref))
}

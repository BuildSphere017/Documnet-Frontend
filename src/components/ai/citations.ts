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

import type { DocKind, DocumentItem } from "@/types"

/** Document kinds in display order, with labels. */
export const DOC_KIND_OPTIONS: { value: DocKind; label: string }[] = [
  { value: "PO", label: "Purchase order" },
  { value: "INVOICE", label: "Invoice" },
  { value: "QUOTATION", label: "Quotation" },
  { value: "TDS", label: "Technical data sheet" },
  { value: "APPROVAL", label: "Approval" },
  { value: "LETTER", label: "Letter" },
  { value: "OTHER", label: "Other" },
]

export const DOC_KIND_VALUES = DOC_KIND_OPTIONS.map((o) => o.value)

export function docKindLabel(kind: DocKind | null | undefined): string | null {
  if (!kind) return null
  return DOC_KIND_OPTIONS.find((o) => o.value === kind)?.label ?? kind
}

/** "₹4,50,000" (Indian grouping) or "USD 1,200.50". */
export function formatAmount(
  amount: number | null | undefined,
  currency?: string | null,
): string | null {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return null
  }

  const code = (currency || "INR").toUpperCase()

  try {
    return new Intl.NumberFormat(code === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency: code,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount)
  } catch {
    // Unknown currency code: plain number with the code.
    return `${code} ${amount.toLocaleString("en-IN")}`
  }
}

/** "15 Mar 2026" from "2026-03-15" (no timezone shift). */
export function formatDocDate(date: string | null | undefined): string | null {
  if (!date) return null

  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date)
  if (!match) return date

  const d = new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]))

  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  })
}

/** True when the document has any extracted key field worth showing. */
export function hasKeyFields(doc: DocumentItem): boolean {
  return Boolean(
    (doc.docKind && doc.docKind !== "OTHER") ||
      doc.partyName ||
      doc.referenceNumber ||
      doc.documentDate ||
      (doc.amount !== null && doc.amount !== undefined) ||
      doc.fields?.productNames?.length,
  )
}

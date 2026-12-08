import { describe, expect, it } from "vitest"

import {
  docKindLabel,
  formatAmount,
  formatDocDate,
  hasKeyFields,
} from "@/components/documents/keyFields"
import type { DocumentItem } from "@/types"

const baseDoc = {
  id: "d1",
  title: "Doc",
  fileName: "doc.pdf",
  mimeType: "application/pdf",
  fileType: "PDF",
  size: 1,
  version: 1,
  status: "READY",
  uploadedById: "u1",
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
} as DocumentItem

describe("key field formatting", () => {
  it("formats INR with Indian digit grouping", () => {
    expect(formatAmount(450000, "INR")).toBe("₹4,50,000")
    expect(formatAmount(1250.5, null)).toBe("₹1,250.50")
  })

  it("formats other currencies and handles missing amounts", () => {
    expect(formatAmount(1200, "USD")).toBe("$1,200")
    expect(formatAmount(null)).toBeNull()
    expect(formatAmount(undefined, "INR")).toBeNull()
  })

  it("formats ISO dates without timezone shift", () => {
    expect(formatDocDate("2026-03-15")).toBe("15 Mar 2026")
    expect(formatDocDate(null)).toBeNull()
  })

  it("labels document kinds", () => {
    expect(docKindLabel("PO")).toBe("Purchase order")
    expect(docKindLabel("TDS")).toBe("Technical data sheet")
    expect(docKindLabel(null)).toBeNull()
  })

  it("hasKeyFields ignores documents with only OTHER kind", () => {
    expect(hasKeyFields(baseDoc)).toBe(false)
    expect(hasKeyFields({ ...baseDoc, docKind: "OTHER" })).toBe(false)
    expect(hasKeyFields({ ...baseDoc, partyName: "L&T" })).toBe(true)
    expect(hasKeyFields({ ...baseDoc, amount: 0 })).toBe(true)
  })
})

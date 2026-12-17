import { describe, expect, it } from "vitest"
import { citedSources } from "@/components/ai/citations"

const sources = [1, 2, 3, 4, 5, 6, 7, 8].map((ref) => ({ ref, title: `Doc ${ref}` }))

describe("citedSources", () => {
  it("keeps only sources the answer cites, in original order with original numbers", () => {
    const text = "Grading 95% [1]. Compare with the superior grade [2, 4] and [1]."
    expect(citedSources(text, sources).map((s) => s.ref)).toEqual([1, 2, 4])
  })

  it("understands ranges", () => {
    expect(citedSources("See [2-3].", sources).map((s) => s.ref)).toEqual([2, 3])
  })

  it("ignores numbers that are not sources", () => {
    expect(citedSources("Issued in [2024] per [1].", sources).map((s) => s.ref)).toEqual([1])
  })

  it("keeps every source when a finished answer cites none", () => {
    expect(citedSources("I found 3 matching documents.", sources)).toHaveLength(8)
  })

  it("while streaming shows only sources cited so far", () => {
    expect(citedSources("Starting the answer", sources, false)).toEqual([])
    expect(citedSources("Starting [3]", sources, false).map((s) => s.ref)).toEqual([3])
  })
})

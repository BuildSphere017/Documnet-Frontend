import { describe, expect, it } from "vitest"
import { withFreshNames } from "@/hooks/useFolderChain"

describe("withFreshNames", () => {
  const trail = [
    { id: "a", name: "Old A" },
    { id: "b", name: "B" },
  ]

  it("uses the URL names until fresh data arrives", () => {
    expect(withFreshNames(trail, undefined)).toBe(trail)
    expect(withFreshNames(trail, [])).toBe(trail)
  })

  it("replaces renamed folders and keeps the rest", () => {
    expect(
      withFreshNames(trail, [
        { id: "a", name: "New A" },
        { id: "b", name: "B" },
      ]),
    ).toEqual([
      { id: "a", name: "New A" },
      { id: "b", name: "B" },
    ])
  })
})

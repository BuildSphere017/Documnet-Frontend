import { describe, expect, it } from "vitest"
import { mapWithConcurrency } from "@/lib/pool"

const tick = () => new Promise((r) => setTimeout(r, 1))

describe("mapWithConcurrency", () => {
  it("never runs more than `limit` calls at once", async () => {
    let running = 0
    let peak = 0
    const items = Array.from({ length: 12 }, (_, i) => i)

    await mapWithConcurrency(items, 5, async (n) => {
      running++
      peak = Math.max(peak, running)
      await tick()
      running--
      return n
    })

    expect(peak).toBe(5)
  })

  it("returns settled results in input order, failures included", async () => {
    const results = await mapWithConcurrency([3, 1, 2], 2, async (n) => {
      await new Promise((r) => setTimeout(r, n))
      if (n === 1) throw new Error("boom")
      return n * 10
    })

    expect(results[0]).toEqual({ status: "fulfilled", value: 30 })
    expect(results[1].status).toBe("rejected")
    expect((results[1] as PromiseRejectedResult).reason).toBeInstanceOf(Error)
    expect(results[2]).toEqual({ status: "fulfilled", value: 20 })
  })

  it("handles an empty list", async () => {
    expect(await mapWithConcurrency([], 5, async () => 1)).toEqual([])
  })
})

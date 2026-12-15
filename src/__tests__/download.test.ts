import { describe, expect, it } from "vitest"

import { filenameFromDisposition } from "@/lib/download"

describe("filenameFromDisposition", () => {
  it("reads a quoted filename", () => {
    expect(
      filenameFromDisposition('attachment; filename="Makphalt-TDS-2026-12-15.zip"'),
    ).toBe("Makphalt-TDS-2026-12-15.zip")
  })

  it("prefers the UTF-8 encoded form", () => {
    expect(
      filenameFromDisposition(
        "attachment; filename=\"a.zip\"; filename*=UTF-8''Bitumen%20TDS.zip",
      ),
    ).toBe("Bitumen TDS.zip")
  })

  it("returns undefined when there is no header", () => {
    expect(filenameFromDisposition(undefined)).toBeUndefined()
    expect(filenameFromDisposition("inline")).toBeUndefined()
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cn, formatBytes, getInitials, timeAgo } from "@/lib/utils"
import { BULK_UPLOAD_MAX_FILES, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@/config/upload"

describe("formatBytes", () => {
  it("handles zero and missing sizes", () => {
    expect(formatBytes(0)).toBe("0 B")
  })

  it("formats each unit", () => {
    expect(formatBytes(512)).toBe("512 B")
    expect(formatBytes(1536)).toBe("1.5 KB")
    expect(formatBytes(305.1 * 1024)).toBe("305.1 KB")
    expect(formatBytes(25 * 1024 * 1024)).toBe("25 MB")
    expect(formatBytes(2 * 1024 ** 3)).toBe("2 GB")
  })

  it("respects the decimals argument", () => {
    expect(formatBytes(1234567, 2)).toBe("1.18 MB")
  })
})

describe("timeAgo", () => {
  const now = new Date("2026-12-08T12:00:00Z")

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(now)
  })
  afterEach(() => vi.useRealTimers())

  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString()

  it("says just now under a minute", () => {
    expect(timeAgo(ago(30_000))).toBe("just now")
  })

  it("uses minutes, hours and days", () => {
    expect(timeAgo(ago(5 * 60_000))).toBe("5m ago")
    expect(timeAgo(ago(3 * 3_600_000))).toBe("3h ago")
    expect(timeAgo(ago(7 * 86_400_000))).toBe("7d ago")
  })

  it("switches to a full date after 30 days", () => {
    expect(timeAgo(ago(45 * 86_400_000))).toMatch(/2026/)
  })
})

describe("getInitials", () => {
  it("takes the first two initials in upper case", () => {
    expect(getInitials("rishabh sharma")).toBe("RS")
    expect(getInitials("Anil Kumar Gupta")).toBe("AK")
    expect(getInitials("Admin")).toBe("A")
  })
})

describe("cn", () => {
  it("merges conflicting tailwind classes, last wins", () => {
    const hidden = false
    expect(cn("p-2", hidden && "hidden", "p-4")).toBe("p-4")
  })
})

describe("upload limits", () => {
  it("match the API limits (25 MB, 10 files)", () => {
    expect(MAX_UPLOAD_MB).toBe(25)
    expect(MAX_UPLOAD_BYTES).toBe(25 * 1024 * 1024)
    expect(BULK_UPLOAD_MAX_FILES).toBe(10)
  })
})

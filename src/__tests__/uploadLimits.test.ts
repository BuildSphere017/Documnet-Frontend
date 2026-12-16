import { describe, expect, it } from "vitest"
import {
  BULK_UPLOAD_MAX_FILES,
  DEFAULT_UPLOAD_LIMITS,
  MAX_UPLOAD_MB,
  resolveUploadLimits,
} from "@/config/upload"

describe("resolveUploadLimits", () => {
  it("falls back to the built-in limits", () => {
    expect(resolveUploadLimits(undefined)).toEqual(DEFAULT_UPLOAD_LIMITS)
    expect(resolveUploadLimits({ maxFileSizeMb: "big", bulkUploadMaxFiles: -1 })).toEqual(
      DEFAULT_UPLOAD_LIMITS,
    )
  })

  it("uses the server's values when present", () => {
    expect(resolveUploadLimits({ maxFileSizeMb: 50, bulkUploadMaxFiles: 20 })).toEqual({
      maxMb: 50,
      maxBytes: 50 * 1024 * 1024,
      maxFiles: 20,
    })
  })

  it("keeps the default file count when only the size is reported", () => {
    const limits = resolveUploadLimits({ maxFileSizeMb: 10 })
    expect(limits.maxMb).toBe(10)
    expect(limits.maxFiles).toBe(BULK_UPLOAD_MAX_FILES)
    expect(MAX_UPLOAD_MB).toBe(25)
  })
})

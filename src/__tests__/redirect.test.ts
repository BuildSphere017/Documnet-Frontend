import { describe, expect, it } from "vitest"
import { loginUrlWithNext, safeNextPath } from "@/lib/redirect"

describe("safeNextPath", () => {
  it("accepts same-origin relative paths with a query", () => {
    expect(safeNextPath("/documents?folderId=1&page=2")).toBe(
      "/documents?folderId=1&page=2",
    )
    expect(safeNextPath("/")).toBe("/")
  })

  it("rejects other origins and odd values", () => {
    for (const bad of [
      null,
      undefined,
      "",
      "documents",
      "https://evil.com",
      "//evil.com",
      "/\\evil.com",
      "/\tevil",
      "javascript:alert(1)",
      "/login",
      "/login?next=/x",
    ]) {
      expect(safeNextPath(bad)).toBeNull()
    }
  })
})

describe("loginUrlWithNext", () => {
  it("adds ?next for a normal page", () => {
    expect(loginUrlWithNext("/documents?page=2")).toBe(
      "/login?next=%2Fdocuments%3Fpage%3D2",
    )
  })

  it("omits ?next for the dashboard or unsafe paths", () => {
    expect(loginUrlWithNext("/")).toBe("/login")
    expect(loginUrlWithNext("//evil.com")).toBe("/login")
  })
})

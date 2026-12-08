import { describe, expect, it } from "vitest"
import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios"
import { getApiErrorMessage, isCancelledRequest } from "@/lib/errors"

function axiosError(status?: number, data?: unknown, code?: string) {
  const config = { headers: new AxiosHeaders() }
  const response = status
    ? ({ status, statusText: "", data, headers: {}, config } as AxiosResponse)
    : undefined
  return new AxiosError("Request failed", code, config, {}, response)
}

describe("getApiErrorMessage", () => {
  it("prefers the API's own message", () => {
    expect(getApiErrorMessage(axiosError(400, { message: "Title is required" }))).toBe(
      "Title is required",
    )
  })

  it("ignores a blank API message and uses the status default", () => {
    expect(getApiErrorMessage(axiosError(403, { message: "   " }))).toBe(
      "You don't have permission to do that",
    )
  })

  it("explains oversized uploads (413)", () => {
    expect(getApiErrorMessage(axiosError(413))).toBe("File is too large")
  })

  it("reports a network failure when there is no response", () => {
    expect(getApiErrorMessage(axiosError())).toBe(
      "Can't reach the server. Check your connection.",
    )
  })

  it("reports cancelled requests", () => {
    expect(getApiErrorMessage(axiosError(undefined, undefined, "ERR_CANCELED"))).toBe(
      "Request cancelled",
    )
  })

  it("falls back for other statuses", () => {
    expect(getApiErrorMessage(axiosError(500, {}), "Upload failed")).toBe("Upload failed")
  })

  it("uses a plain Error's message", () => {
    expect(getApiErrorMessage(new Error("Boom"))).toBe("Boom")
  })

  it("falls back for unknown values", () => {
    expect(getApiErrorMessage("weird")).toBe("Something went wrong")
    expect(getApiErrorMessage(null, "Custom")).toBe("Custom")
  })
})

describe("isCancelledRequest", () => {
  it("detects axios cancellations", () => {
    expect(isCancelledRequest(axiosError(undefined, undefined, "ERR_CANCELED"))).toBe(true)
  })

  it("detects AbortController aborts", () => {
    expect(isCancelledRequest(new DOMException("aborted", "AbortError"))).toBe(true)
  })

  it("is false for real failures", () => {
    expect(isCancelledRequest(axiosError(500))).toBe(false)
    expect(isCancelledRequest(new Error("x"))).toBe(false)
  })
})

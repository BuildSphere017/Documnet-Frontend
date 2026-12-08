import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest"

const toastMock = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  loading: vi.fn(() => "toast-id"),
  dismiss: vi.fn(),
  message: vi.fn(),
}))
vi.mock("sonner", () => ({ toast: toastMock }))

const getDownloadUrl = vi.hoisted(() => vi.fn())
vi.mock("@/services/document.service", () => ({
  documentService: { getDownloadUrl },
}))

import { canShareFiles, copyLink, nativeShare, shareFileDirectly, shareToWhatsApp } from "@/lib/share"

// Writable view of navigator for installing share / canShare stubs.
const nav = navigator as unknown as Record<string, unknown>

describe("share helpers", () => {
  let openSpy: MockInstance<typeof window.open>

  beforeEach(() => {
    openSpy = vi.spyOn(window, "open").mockReturnValue(null)
    Object.values(toastMock).forEach((m) => m.mockClear())
  })

  afterEach(() => {
    Reflect.deleteProperty(navigator, "share")
    Reflect.deleteProperty(navigator, "canShare")
    vi.unstubAllGlobals()
  })

  it("copyLink copies and confirms", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true })

    await copyLink("https://app/share/abc")

    expect(writeText).toHaveBeenCalledWith("https://app/share/abc")
    expect(toastMock.success).toHaveBeenCalledWith("Link copied")
  })

  it("copyLink reports clipboard failures", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
      configurable: true,
    })

    await copyLink("x")

    expect(toastMock.error).toHaveBeenCalledWith("Couldn't copy link")
  })

  it("shareToWhatsApp opens wa.me with the encoded message, without opener", () => {
    shareToWhatsApp("https://app/d/1", "Spec sheet")

    expect(openSpy).toHaveBeenCalledWith(
      `https://wa.me/?text=${encodeURIComponent("Spec sheet\nhttps://app/d/1")}`,
      "_blank",
      "noopener,noreferrer",
    )
  })

  it("nativeShare uses the share sheet when available", async () => {
    nav.share = vi.fn().mockResolvedValue(undefined)

    await nativeShare({ title: "TDS", url: "https://app/x" })

    expect(nav.share).toHaveBeenCalledWith({ title: "TDS", text: undefined, url: "https://app/x" })
    expect(openSpy).not.toHaveBeenCalled()
  })

  it("nativeShare does nothing when the user cancels the sheet", async () => {
    // Browsers reject with a DOMException named AbortError (an Error subclass there).
    const abort = Object.assign(new Error("cancel"), { name: "AbortError" })
    nav.share = vi.fn().mockRejectedValue(abort)

    await nativeShare({ title: "TDS", url: "https://app/x" })

    expect(openSpy).not.toHaveBeenCalled()
  })

  it("nativeShare falls back to WhatsApp without a share sheet", async () => {
    await nativeShare({ title: "TDS", url: "https://app/x" })

    expect(openSpy).toHaveBeenCalledWith(expect.stringContaining("https://wa.me/?text="), "_blank", "noopener,noreferrer")
  })

  it("canShareFiles is false when the browser can't share files", () => {
    expect(canShareFiles()).toBe(false)
    nav.canShare = vi.fn(() => true)
    expect(canShareFiles()).toBe(true)
  })

  it("shareFileDirectly downloads instead when file sharing is unsupported", async () => {
    getDownloadUrl.mockResolvedValue({ url: "https://storage/f.pdf", fileName: "f.pdf" })
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(new Blob(["pdf"]), { status: 200 })))
    const fallback = vi.fn()

    await shareFileDirectly("doc-1", "Spec", fallback)

    expect(fallback).toHaveBeenCalledWith("doc-1")
    expect(toastMock.dismiss).toHaveBeenCalledWith("toast-id")
  })

  it("shareFileDirectly falls back to download when fetching fails", async () => {
    getDownloadUrl.mockRejectedValue(new Error("403"))
    const fallback = vi.fn()

    await shareFileDirectly("doc-2", "Spec", fallback)

    expect(fallback).toHaveBeenCalledWith("doc-2")
    expect(toastMock.error).toHaveBeenCalled()
  })
})

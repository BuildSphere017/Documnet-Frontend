import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios"
import SharePage from "@/pages/SharePage"
import type { SharedDocumentInfo } from "@/services/document.service"

const documentService = vi.hoisted(() => ({
  getShared: vi.fn(),
  accessShared: vi.fn(),
}))
vi.mock("@/services/document.service", () => ({ documentService }))

const info: SharedDocumentInfo = {
  title: "MAK_BITUPOXY_TDS",
  fileName: "MAK_BITUPOXY_TDS.pdf",
  fileType: "PDF",
  mimeType: "application/pdf",
  size: 305.1 * 1024,
  expiresAt: "2026-12-15T10:00:00Z",
  passwordProtected: false,
}

function apiError(status: number, message?: string) {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError("fail", undefined, config, {}, {
    status,
    statusText: "",
    data: message ? { message } : {},
    headers: {},
    config,
  } as AxiosResponse)
}

function renderShare(token = "tok123") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/share/${token}`]}>
        <Routes>
          <Route path="/share/:token" element={<SharePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe("SharePage", () => {
  beforeEach(() => {
    documentService.getShared.mockReset()
    documentService.accessShared.mockReset()
    vi.spyOn(console, "error").mockImplementation(() => {}) // jsdom "navigation not implemented"
  })

  it("shows the shared file's details", async () => {
    documentService.getShared.mockResolvedValue(info)
    renderShare()

    expect(await screen.findByRole("heading", { name: "MAK_BITUPOXY_TDS" })).toBeInTheDocument()
    expect(screen.getByText(/MAK_BITUPOXY_TDS\.pdf · 305\.1 KB/)).toBeInTheDocument()
    expect(screen.getByText(/Link expires/)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /preview/i })).toBeInTheDocument()
    expect(documentService.getShared).toHaveBeenCalledWith("tok123")
  })

  it("hides Preview for files browsers can't show inline", async () => {
    documentService.getShared.mockResolvedValue({
      ...info,
      fileType: "EXCEL",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    })
    renderShare()

    await screen.findByRole("button", { name: /download/i })
    expect(screen.queryByRole("button", { name: /preview/i })).not.toBeInTheDocument()
  })

  it("shows 'Link unavailable' for invalid or expired links", async () => {
    documentService.getShared.mockRejectedValue(apiError(404))
    renderShare()

    expect(await screen.findByText("Link unavailable")).toBeInTheDocument()
    expect(screen.getByText(/invalid, has expired/)).toBeInTheDocument()
  })

  it("explains rate limiting", async () => {
    documentService.getShared.mockRejectedValue(apiError(429))
    renderShare()

    expect(await screen.findByText(/Too many requests/)).toBeInTheDocument()
  })

  it("requires the password before downloading a protected link", async () => {
    documentService.getShared.mockResolvedValue({ ...info, passwordProtected: true })
    documentService.accessShared.mockResolvedValue({ url: "https://storage/x", fileName: "x.pdf", expiresInSeconds: 300 })
    renderShare()

    const download = await screen.findByRole("button", { name: /download/i })
    expect(download).toBeDisabled()

    await userEvent.type(screen.getByLabelText(/password/i), "s3cret")
    expect(download).toBeEnabled()
    await userEvent.click(download)

    expect(documentService.accessShared).toHaveBeenCalledWith("tok123", {
      password: "s3cret",
      download: true,
    })
  })

  it("shows the server's message when access is refused", async () => {
    documentService.getShared.mockResolvedValue({ ...info, passwordProtected: true })
    documentService.accessShared.mockRejectedValue(apiError(403, "Incorrect password"))
    renderShare()

    await userEvent.type(await screen.findByLabelText(/password/i), "wrong")
    await userEvent.click(screen.getByRole("button", { name: /download/i }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect password")
  })
})

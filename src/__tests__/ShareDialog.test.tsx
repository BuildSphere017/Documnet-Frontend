import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ShareDialog } from "@/components/documents/ShareDialog"
import type { DocumentItem } from "@/types"

const documentService = vi.hoisted(() => ({
  share: vi.fn(),
  listShares: vi.fn(),
  revokeShare: vi.fn(),
}))
vi.mock("@/services/document.service", () => ({ documentService }))

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock("sonner", () => ({ toast }))

const doc = (id: string, title = `Doc ${id}`) => ({ id, title }) as DocumentItem

function renderDialog(initial: DocumentItem | null) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const onOpenChange = vi.fn()
  const ui = (d: DocumentItem | null) => (
    <QueryClientProvider client={qc}>
      <ShareDialog doc={d} onOpenChange={onOpenChange} />
    </QueryClientProvider>
  )
  const utils = render(ui(initial))
  return { ...utils, rerenderWith: (d: DocumentItem | null) => utils.rerender(ui(d)) }
}

describe("ShareDialog", () => {
  beforeEach(() => {
    Object.values(documentService).forEach((m) => m.mockReset())
    documentService.listShares.mockResolvedValue([])
  })

  it("defaults to a 7 day expiry and has no 'never expires' option", () => {
    renderDialog(doc("a"))
    expect(screen.getByRole("combobox", { name: /link expires/i })).toHaveTextContent("7 days")
    expect(screen.queryByText(/never expires/i)).not.toBeInTheDocument()
  })

  it("ignores a link created for a document the dialog no longer shows", async () => {
    let resolveShare!: (v: unknown) => void
    documentService.share.mockReturnValue(new Promise((r) => (resolveShare = r)))
    const { rerenderWith } = renderDialog(doc("a"))

    await userEvent.click(screen.getByRole("button", { name: /create link/i }))
    rerenderWith(doc("b"))
    resolveShare({ token: "t", url: "/share/t", expiresAt: null, passwordProtected: false })

    await waitFor(() => expect(documentService.share).toHaveBeenCalledWith("a", expect.anything()))
    // Still the form for "b", not the link for "a".
    expect(screen.getByRole("button", { name: /create link/i })).toBeInTheDocument()
    expect(screen.queryByLabelText("Share link")).not.toBeInTheDocument()
  })

  it("lists active links and revokes one", async () => {
    documentService.listShares.mockResolvedValue([
      {
        id: "s1",
        url: "/share/abc",
        createdAt: "2026-12-01T10:00:00Z",
        expiresAt: "2026-12-08T10:00:00Z",
        maxViews: 5,
        viewCount: 2,
        passwordProtected: true,
        createdBy: { id: "u1", fullName: "Asha" },
      },
    ])
    documentService.revokeShare.mockResolvedValue(undefined)
    renderDialog(doc("a"))

    expect(await screen.findByText(/Active links \(1\)/)).toBeInTheDocument()
    expect(screen.getByText(/2 of 5 views/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: /revoke link/i }))
    await waitFor(() => expect(documentService.revokeShare).toHaveBeenCalledWith("a", "s1"))
    expect(toast.success).toHaveBeenCalledWith("Link revoked")
  })
})

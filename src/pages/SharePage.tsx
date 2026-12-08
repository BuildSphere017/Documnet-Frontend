import { useState } from "react"
import { useParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { Download, Eye, Link2Off, Loader2, Lock } from "lucide-react"
import { isAxiosError } from "axios"

import logo from "@/assets/logo.png"
import { FileTypeIcon } from "@/components/common/FileTypeIcon"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { getApiErrorMessage } from "@/lib/errors"
import { formatBytes, formatDate } from "@/lib/utils"
import { documentService } from "@/services/document.service"

/** Browsers can show these inline; everything else is download-only. */
function canPreviewInline(mimeType: string) {
  return mimeType === "application/pdf" || mimeType.startsWith("image/") || mimeType.startsWith("video/")
}

/**
 * Public page for a share link (/share/:token). No login needed:
 * shows the shared document and lets the visitor preview or download it.
 */
export default function SharePage() {
  const { token = "" } = useParams()
  const [password, setPassword] = useState("")
  const [busy, setBusy] = useState<"preview" | "download" | null>(null)
  const [accessError, setAccessError] = useState<string | null>(null)

  const info = useQuery({
    queryKey: ["share", token],
    queryFn: () => documentService.getShared(token),
    retry: false,
    staleTime: 60_000,
  })

  const open = async (mode: "preview" | "download") => {
    if (busy) return
    setBusy(mode)
    setAccessError(null)

    // Open the tab synchronously (before awaiting) so popup blockers allow it.
    const tab = mode === "preview" ? window.open("", "_blank") : null
    if (tab) tab.opener = null

    try {
      const { url } = await documentService.accessShared(token, {
        password: password || undefined,
        download: mode === "download",
      })

      if (mode === "preview" && tab) {
        tab.location.href = url
      } else {
        window.location.assign(url)
      }
    } catch (err) {
      tab?.close()
      setAccessError(getApiErrorMessage(err, "Couldn't open this document"))
      // The link may have just hit its view limit or expired.
      if (isAxiosError(err) && err.response?.status === 404) void info.refetch()
    } finally {
      setBusy(null)
    }
  }

  const doc = info.data
  const needsPassword = Boolean(doc?.passwordProtected)

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10 text-foreground">
      <img src={logo} alt="Makphalt" className="mb-8 h-10 w-auto" />

      <main className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-sm">
        {info.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading shared document…
          </div>
        ) : info.isError || !doc ? (
          <div className="py-6 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Link2Off className="h-6 w-6 text-muted-foreground" />
            </div>
            <h1 className="text-lg font-semibold">Link unavailable</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {isAxiosError(info.error) && info.error.response?.status === 429
                ? "Too many requests. Please wait a few minutes and try again."
                : "This share link is invalid, has expired or has reached its view limit. Ask the sender for a new link."}
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-start gap-4">
              <FileTypeIcon type={doc.fileType} className="h-12 w-12 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Shared document</p>
                <h1 className="mt-1 break-words text-lg font-semibold leading-snug">{doc.title}</h1>
                <p className="mt-1 break-all text-xs text-muted-foreground">
                  {doc.fileName} · {formatBytes(doc.size)}
                </p>
                {doc.expiresAt && (
                  <p className="mt-1 text-xs text-muted-foreground">Link expires {formatDate(doc.expiresAt)}</p>
                )}
              </div>
            </div>

            <form
              className="mt-6 space-y-3"
              onSubmit={(e) => {
                e.preventDefault()
                void open("download")
              }}
            >
              {needsPassword && (
                <div className="space-y-1.5">
                  <Label htmlFor="share-password" className="flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5" /> Password
                  </Label>
                  <Input
                    id="share-password"
                    type="password"
                    autoComplete="off"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter the password you were given"
                    required
                  />
                </div>
              )}

              {accessError && (
                <p role="alert" className="text-sm text-destructive">
                  {accessError}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2">
                {canPreviewInline(doc.mimeType) && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!!busy || (needsPassword && !password)}
                    onClick={() => void open("preview")}
                  >
                    {busy === "preview" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
                    Preview
                  </Button>
                )}
                <Button
                  type="submit"
                  disabled={!!busy || (needsPassword && !password)}
                  className={canPreviewInline(doc.mimeType) ? undefined : "col-span-2"}
                >
                  {busy === "download" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  Download
                </Button>
              </div>
            </form>
          </>
        )}
      </main>

      <p className="mt-6 text-xs text-muted-foreground">Shared securely from Makphalt DMS</p>
    </div>
  )
}

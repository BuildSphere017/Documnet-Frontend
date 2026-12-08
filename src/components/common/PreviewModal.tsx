import { useEffect, useState } from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { X, Download, Loader2, AlertCircle, ZoomIn, ZoomOut, RotateCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { documentService } from "@/services/document.service"
import { getApiErrorMessage } from "@/lib/errors"
import { pdfViewerHash } from "@/components/ai/citations"

interface PreviewModalProps {
  docId: string | null
  docTitle?: string
  fileType?: string
  /** PDFs: open at this page (e.g. from an AI citation). */
  page?: number | null
  /** PDFs: phrase to search for in the viewer, where supported. */
  highlight?: string
  onClose: () => void
  onDownload?: () => void
}

const toolbarButton = "h-8 text-white/70 hover:bg-white/10 hover:text-white"

export function PreviewModal({ docId, docTitle, fileType, page, highlight, onClose, onDownload }: PreviewModalProps) {
  const [url, setUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [zoom, setZoom] = useState(100)
  const [rotation, setRotation] = useState(0)

  const isImage = fileType === "IMAGE" || ["jpg", "jpeg", "png", "gif", "webp", "svg"].some(
    (ext) => docTitle?.toLowerCase().endsWith(`.${ext}`)
  )
  const isPDF = fileType === "PDF" || docTitle?.toLowerCase().endsWith(".pdf")

  useEffect(() => {
    setUrl(null)
    setError(null)
    setZoom(100)
    setRotation(0)

    if (!docId) {
      setLoading(false)
      return
    }

    // Ignore a slow response for a document the user has already left,
    // so document A's file can never appear under document B's title.
    let cancelled = false
    setLoading(true)

    documentService.getDownloadUrl(docId)
      .then(({ url }) => {
        if (!cancelled) setUrl(url)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, "Could not load the file. Try downloading it instead."))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [docId])

  return (
    <DialogPrimitive.Root open={!!docId} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />

        <DialogPrimitive.Content
          className="fixed inset-0 z-50 flex flex-col focus:outline-none"
          onPointerDownOutside={(e) => e.preventDefault()}
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-black/60 px-4 py-3">
            <DialogPrimitive.Title className="truncate font-medium text-white">
              {docTitle ?? "Preview"}
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="sr-only">
              Document preview
            </DialogPrimitive.Description>

            <div className="flex shrink-0 items-center gap-1.5">
              {isImage && (
                <>
                  <Button size="sm" variant="ghost" className={toolbarButton}
                    onClick={() => setZoom((z) => Math.max(25, z - 25))} aria-label="Zoom out" title="Zoom out">
                    <ZoomOut className="h-4 w-4" />
                  </Button>
                  <span className="min-w-[3rem] text-center text-sm text-white/60" aria-live="polite">{zoom}%</span>
                  <Button size="sm" variant="ghost" className={toolbarButton}
                    onClick={() => setZoom((z) => Math.min(200, z + 25))} aria-label="Zoom in" title="Zoom in">
                    <ZoomIn className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" className={toolbarButton}
                    onClick={() => setRotation((r) => (r + 90) % 360)} aria-label="Rotate" title="Rotate">
                    <RotateCw className="h-4 w-4" />
                  </Button>
                  <div className="mx-1 h-5 w-px bg-white/20" />
                </>
              )}
              {onDownload && (
                <Button size="sm" variant="ghost" className={`${toolbarButton} gap-1.5`} onClick={onDownload}>
                  <Download className="h-4 w-4" /> Download
                </Button>
              )}
              <DialogPrimitive.Close asChild>
                <Button size="icon" variant="ghost" className={`${toolbarButton} w-8`} aria-label="Close preview">
                  <X className="h-4 w-4" />
                </Button>
              </DialogPrimitive.Close>
            </div>
          </div>

          {/* Content: clicking the empty backdrop area closes the preview */}
          <div
            className="flex flex-1 items-center justify-center overflow-auto p-4"
            onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
          >
            {loading && (
              <div className="flex flex-col items-center gap-3 text-white/60" role="status">
                <Loader2 className="h-8 w-8 animate-spin" />
                <p className="text-sm">Loading preview…</p>
              </div>
            )}

            {error && (
              <div className="flex flex-col items-center gap-3 text-white/60" role="alert">
                <AlertCircle className="h-8 w-8 text-destructive" />
                <p className="text-sm">{error}</p>
                {onDownload && (
                  <Button variant="outline" size="sm" onClick={onDownload} className="mt-2">
                    <Download className="h-4 w-4" /> Download instead
                  </Button>
                )}
              </div>
            )}

            {url && !loading && !error && (
              <>
                {isPDF && (
                  <iframe
                    src={`${url}${pdfViewerHash(page, highlight)}`}
                    className="h-full w-full rounded-lg border-0"
                    style={{ minHeight: "70vh" }}
                    title={docTitle ?? "Document preview"}
                  />
                )}

                {isImage && (
                  <div className="flex items-center justify-center overflow-auto">
                    <img
                      src={url}
                      alt={docTitle ?? "Document preview"}
                      className="rounded-lg object-contain shadow-2xl transition-transform duration-200"
                      style={{
                        maxWidth: `${zoom}%`,
                        maxHeight: "75vh",
                        transform: `rotate(${rotation}deg)`,
                      }}
                    />
                  </div>
                )}

                {!isPDF && !isImage && (
                  <div className="flex flex-col items-center gap-3 text-white/60">
                    <AlertCircle className="h-8 w-8" />
                    <p className="text-sm">Preview not available for this file type.</p>
                    {onDownload && (
                      <Button variant="outline" size="sm" onClick={onDownload} className="mt-2">
                        <Download className="h-4 w-4" /> Download to view
                      </Button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

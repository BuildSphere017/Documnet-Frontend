import { useCallback, useRef, useState } from "react"
import { toast } from "sonner"

import {
  documentService,
  type DocumentZipRequest,
} from "@/services/document.service"
import { getApiErrorMessage } from "@/lib/errors"
import { startNativeDownload } from "@/lib/download"

/**
 * Download documents as one ZIP.
 *
 * The server checks access and size limits first (errors come back as a
 * toast), then returns a single-use link that the browser downloads
 * natively: straight to disk, with the browser's own progress bar, so a
 * large ZIP is never held in page memory.
 */
export function useZipDownload() {
  const [pending, setPending] = useState(false)
  const busy = useRef(false)

  const download = useCallback(
    async (request: DocumentZipRequest, label: string) => {
      if (busy.current) return false
      busy.current = true
      setPending(true)

      const toastId = toast.loading(`Preparing ZIP of ${label}…`)

      try {
        const zip = await documentService.prepareZip(request)

        startNativeDownload(zip.url)

        toast.success(
          `Downloading ${zip.fileName} (${zip.fileCount} file${zip.fileCount === 1 ? "" : "s"})`,
          {
            id: toastId,
            description:
              zip.unavailableCount > 0
                ? `${zip.unavailableCount} selected document${zip.unavailableCount === 1 ? " is" : "s are"} no longer available and ${zip.unavailableCount === 1 ? "is" : "are"} listed in _manifest.txt inside the ZIP.`
                : "Track progress in your browser's downloads.",
          },
        )
        return true
      } catch (error) {
        toast.error(getApiErrorMessage(error, "Couldn't create the ZIP"), {
          id: toastId,
        })
        return false
      } finally {
        busy.current = false
        setPending(false)
      }
    },
    [],
  )

  return { download, pending }
}

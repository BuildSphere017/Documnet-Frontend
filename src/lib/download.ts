/** Save a Blob as a file via a temporary object URL. */
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")

  link.href = url
  link.download = filename
  link.rel = "noopener"
  link.style.display = "none"
  document.body.appendChild(link)
  link.click()
  link.remove()

  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Let the browser download a URL itself. The server answers with
 * Content-Disposition: attachment, so the page stays where it is.
 */
export function startNativeDownload(url: string) {
  window.location.assign(url)
}

/** Filename from a Content-Disposition header, if it has one. */
export function filenameFromDisposition(
  header: string | null | undefined,
): string | undefined {
  if (!header) return undefined

  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header)
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1].trim())
    } catch {
      /* fall through to the plain form */
    }
  }

  const plain = /filename="?([^";]+)"?/i.exec(header)
  return plain?.[1].trim() || undefined
}

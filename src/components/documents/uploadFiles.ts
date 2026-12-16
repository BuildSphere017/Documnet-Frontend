import { toast } from "sonner"

import { DEFAULT_UPLOAD_LIMITS, type UploadLimits } from "@/config/upload"

/** File types the upload inputs accept. */
export const UPLOAD_ACCEPT =
  ".pdf,.doc,.docx,.pptx,.xls,.xlsx,.zip,image/*,video/*"

/** Old binary PowerPoint files can't be read for search, so they're refused. */
export const isLegacyPpt = (f: File) =>
  /\.ppt$/i.test(f.name) || f.type === "application/vnd.ms-powerpoint"

/**
 * Keep only files that can be uploaded: drop anything over the size
 * limit and anything beyond the remaining bulk slots, and tell the
 * user what was skipped.
 *
 * Checking up front matters: one oversized file would otherwise make
 * the server reject the whole batch after it has been uploaded.
 */
export function filterUploadableFiles(
  incoming: File[],
  room?: number,
  limits: UploadLimits = DEFAULT_UPLOAD_LIMITS,
): File[] {
  const { maxBytes, maxMb, maxFiles } = limits
  room ??= maxFiles
  const legacyPpt = incoming.filter(isLegacyPpt)
  const candidates = incoming.filter((f) => !isLegacyPpt(f))

  const tooBig = candidates.filter((f) => f.size > maxBytes)
  const okSize = candidates.filter((f) => f.size <= maxBytes)

  if (legacyPpt.length) {
    const names = legacyPpt.slice(0, 3).map((f) => f.name).join(", ")
    toast.warning(
      `Skipped old PowerPoint (.ppt) file${legacyPpt.length === 1 ? "" : "s"}: ${names}. Please save as .pptx or PDF and upload again.`,
    )
  }

  const accepted = okSize.slice(0, Math.max(0, room))
  const overLimit = okSize.length - accepted.length

  if (tooBig.length) {
    const names = tooBig.slice(0, 3).map((f) => f.name).join(", ")
    const more = tooBig.length > 3 ? ` and ${tooBig.length - 3} more` : ""
    toast.warning(
      `Skipped ${tooBig.length} file${tooBig.length === 1 ? "" : "s"} over ${maxMb} MB: ${names}${more}`,
    )
  }

  if (overLimit > 0) {
    toast.warning(
      `You can upload up to ${maxFiles} files at once. ${overLimit} file${overLimit === 1 ? " was" : "s were"} not added.`,
    )
  }

  return accepted
}

/** Files carried by a drag event, if it is dragging files at all. */
export function isFileDrag(e: DragEvent | React.DragEvent): boolean {
  return Array.from(e.dataTransfer?.types ?? []).includes("Files")
}

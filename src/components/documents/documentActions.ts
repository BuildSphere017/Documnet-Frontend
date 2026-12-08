import type { DocumentItem } from "@/types"

/**
 * Everything a document card, table row, menu or detail panel can do.
 *
 * Admin-only actions are optional: the page passes them only to admins,
 * so components simply hide whatever is undefined.
 */
export interface DocumentActions {
  onOpen: (doc: DocumentItem) => void
  onPreview: (doc: DocumentItem) => void
  onDownload: (doc: DocumentItem) => void
  onToggleFavorite: (doc: DocumentItem) => void
  onAskAi: (doc: DocumentItem) => void
  /** Create a public share link and copy it. */
  onShare?: (doc: DocumentItem) => void

  onTogglePin?: (doc: DocumentItem) => void
  onEditTags?: (doc: DocumentItem) => void
  onReprocess?: (doc: DocumentItem) => void
  onVersions?: (doc: DocumentItem) => void
  onMove?: (doc: DocumentItem) => void
  onDelete?: (doc: DocumentItem) => void
}

export type DocumentFileKindFilter = "all" | DocumentItem["fileType"]
export type DocumentStatusFilter = "all" | DocumentItem["status"]
export type DocumentView = "grid" | "list"

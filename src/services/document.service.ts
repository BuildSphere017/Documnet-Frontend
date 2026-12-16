import { api } from "@/lib/api"
import type { DocKind, DocumentItem, Paginated } from "@/types"

/** Filters accepted by the ZIP endpoint (same meaning as the list's). */
export interface DocumentZipFilter {
  q?: string
  categoryId?: string
  folderId?: string
  /** With folderId: include sub-folders too, keeping their structure. */
  includeSubfolders?: boolean
  tagId?: string
  pinned?: boolean
  fileType?: DocumentItem["fileType"]
  status?: DocumentItem["status"]
  docKind?: DocKind
}

/** Answer from POST /documents/download-zip/prepare. */
export interface PreparedZip {
  /** Single-use link, valid for 2 minutes. */
  url: string
  expiresAt: string
  fileName: string
  fileCount: number
  /** Requested documents that were missing or not accessible. */
  unavailableCount: number
  totalBytes: number
}

/** Either an explicit selection or "everything matching these filters". */
export type DocumentZipRequest =
  | { documentIds: string[] }
  | { filter: DocumentZipFilter }

export interface ListDocumentsParams {
  q?: string
  categoryId?: string
  folderId?: string
  tagId?: string
  /** Only pinned documents. */
  pinned?: boolean
  fileType?: DocumentItem["fileType"]
  status?: DocumentItem["status"]
  /* Structured key-field filters. */
  docKind?: DocKind
  party?: string
  referenceNumber?: string
  /** YYYY-MM-DD */
  dateFrom?: string
  /** YYYY-MM-DD */
  dateTo?: string
  amountMin?: number
  amountMax?: number
  sortBy?: DocumentSortKey
  sortDir?: "asc" | "desc"
  page?: number
  pageSize?: number
}

/** Columns the API can sort the documents list by. */
export type DocumentSortKey =
  | "title"
  | "createdAt"
  | "size"
  | "fileType"
  | "status"
  | "category"
  | "folder"
  | "uploadedBy"
  | "documentDate"
  | "amount"
  | "partyName"

/** Public info about a shared document (share page, no login). */
export interface SharedDocumentInfo {
  title: string
  fileName: string
  fileType: DocumentItem["fileType"]
  mimeType: string
  size: number
  expiresAt: string | null
  passwordProtected: boolean
}

export interface SharedDocumentAccess {
  url: string
  fileName: string
  expiresInSeconds: number
}

export interface UploadDocumentPayload {
  title: string
  keyword?: string
  categoryId?: string
  folderId?: string
  description?: string
  file: File
}

export interface ShareResult {
  token: string
  url: string
  expiresAt: string | null
  passwordProtected: boolean
}

/** An active share link of a document (GET /documents/:id/shares). */
export interface ShareLink {
  id: string
  url: string
  createdAt: string
  expiresAt: string | null
  maxViews: number | null
  viewCount: number
  passwordProtected: boolean
  createdBy?: { id: string; fullName: string } | null
}

export interface DocumentUrlResult {
  url: string
  fileName: string
}

export interface DocumentVersionEntry {
  version: number
  size: number
  note?: string | null
  uploadedBy?: string | null
  createdAt: string
  isCurrent: boolean
  fileName?: string
}

export interface DocumentVersions {
  documentId: string
  title: string
  current: DocumentVersionEntry
  history: DocumentVersionEntry[]
}

export interface BulkUploadResult {
  fileName: string
  status: "uploaded" | "versioned" | "duplicate" | "failed"
  title?: string
  version?: number
  /** Why a "failed" file failed (e.g. a name conflict), when known. */
  message?: string
}

export const documentService = {
  // ─────────────────────────────────────────────
  // LIST DOCUMENTS
  // ─────────────────────────────────────────────
  async list(
    params: ListDocumentsParams
  ): Promise<Paginated<DocumentItem>> {
    const { data } = await api.get<Paginated<DocumentItem>>(
      "/documents",
      { params }
    )

    return data
  },

  // ─────────────────────────────────────────────
  // UPLOAD DOCUMENT
  // ─────────────────────────────────────────────
  async upload(
    payload: UploadDocumentPayload,
    onProgress?: (pct: number) => void,
    /** Aborts the upload (e.g. the upload sheet was closed). */
    signal?: AbortSignal
  ): Promise<DocumentItem> {
    const form = new FormData()

    form.append("title", payload.title)

    if (payload.keyword) {
      form.append("keyword", payload.keyword)
    }

    if (payload.categoryId) {
      form.append("categoryId", payload.categoryId)
    }

    if (payload.folderId) {
      form.append("folderId", payload.folderId)
    }

    if (payload.description) {
      form.append("description", payload.description)
    }

    form.append("file", payload.file)

    const { data } = await api.post<DocumentItem>(
      "/documents",
      form,
      {
        signal,

        headers: {
          "Content-Type": "multipart/form-data",
        },

        onUploadProgress: (e) => {
          if (onProgress && e.total) {
            onProgress(
              Math.round(
                (e.loaded / e.total) * 100
              )
            )
          }
        },
      }
    )

    return data
  },

  // ─────────────────────────────────────────────
  // GET DOCUMENT URL
  //
  // download = false
  // → Preview URL
  //
  // download = true
  // → Download URL
  // ─────────────────────────────────────────────
  async getDownloadUrl(
    id: string,
    download = false
  ): Promise<DocumentUrlResult> {
    const { data } = await api.get<DocumentUrlResult>(
      `/documents/${id}/download`,
      {
        params: download
          ? { download: "true" }
          : undefined,
      }
    )

    return data
  },

  // ─────────────────────────────────────────────
  // PREVIEW DOCUMENT
  // ─────────────────────────────────────────────
  async getPreviewUrl(
    id: string
  ): Promise<DocumentUrlResult> {
    return this.getDownloadUrl(id, false)
  },

  // ─────────────────────────────────────────────
  // DOWNLOAD DOCUMENT
  // ─────────────────────────────────────────────
  async getDirectDownloadUrl(
    id: string
  ): Promise<DocumentUrlResult> {
    return this.getDownloadUrl(id, true)
  },

  // ─────────────────────────────────────────────
  // DOWNLOAD SEVERAL DOCUMENTS AS ONE ZIP
  //
  // Step 1: the server checks access and limits and returns a single-use,
  // 2-minute link. Step 2 (startNativeDownload) hands that link to the
  // browser, which streams the ZIP straight to disk. No storage URL or
  // key ever reaches the browser.
  // ─────────────────────────────────────────────
  async prepareZip(request: DocumentZipRequest): Promise<PreparedZip> {
    const { data } = await api.post<PreparedZip>(
      "/documents/download-zip/prepare",
      request
    )

    // A relative link is relative to the API base URL.
    const url = /^https?:\/\//i.test(data.url)
      ? data.url
      : `${String(api.defaults.baseURL ?? "").replace(/\/+$/, "")}${data.url}`

    return { ...data, url: new URL(url, window.location.origin).toString() }
  },

  // ─────────────────────────────────────────────
  // DELETE DOCUMENT
  // ─────────────────────────────────────────────
  async remove(id: string): Promise<void> {
    await api.delete(`/documents/${id}`)
  },

  // ─────────────────────────────────────────────
  // REPROCESS DOCUMENT
  // ─────────────────────────────────────────────
  async reprocess(id: string): Promise<void> {
    await api.post(`/documents/${id}/reprocess`)
  },

  // ─────────────────────────────────────────────
  // BULK UPLOAD
  // ─────────────────────────────────────────────
  async bulkUpload(
    files: File[],
    categoryId: string | undefined,
    folderId: string | undefined,
    onProgress?: (pct: number) => void,
    signal?: AbortSignal
  ): Promise<{
    total: number
    results: BulkUploadResult[]
  }> {
    const form = new FormData()

    if (categoryId) {
      form.append("categoryId", categoryId)
    }

    if (folderId) {
      form.append("folderId", folderId)
    }

    files.forEach((file) => {
      form.append("files", file)
    })

    const { data } = await api.post(
      "/documents/bulk",
      form,
      {
        signal,

        headers: {
          "Content-Type": "multipart/form-data",
        },

        onUploadProgress: (e) => {
          if (onProgress && e.total) {
            onProgress(
              Math.round(
                (e.loaded / e.total) * 100
              )
            )
          }
        },
      }
    )

    return data
  },

  // ─────────────────────────────────────────────
  // CREATE SHARE LINK
  // ─────────────────────────────────────────────
  async share(
    id: string,
    payload: {
      password?: string
      expiresInHours?: number
      maxViews?: number
    }
  ): Promise<ShareResult> {
    const { data } =
      await api.post<ShareResult>(
        `/documents/${id}/share`,
        payload
      )

    return data
  },

  /** Active links (admins: all; others: their own), newest first. */
  async listShares(id: string): Promise<ShareLink[]> {
    const { data } = await api.get<ShareLink[]>(`/documents/${id}/shares`)
    return data
  },

  async revokeShare(id: string, shareId: string): Promise<void> {
    await api.post(`/documents/${id}/shares/${shareId}/revoke`)
  },

  // ─────────────────────────────────────────────
  // PUBLIC SHARE LINK (no login)
  // ─────────────────────────────────────────────
  async getShared(token: string): Promise<SharedDocumentInfo> {
    const { data } = await api.get<SharedDocumentInfo>(
      `/share/${encodeURIComponent(token)}`
    )
    return data
  },

  async accessShared(
    token: string,
    payload: { password?: string; download?: boolean }
  ): Promise<SharedDocumentAccess> {
    const { data } = await api.post<SharedDocumentAccess>(
      `/share/${encodeURIComponent(token)}/access`,
      payload
    )
    return data
  },

  // ─────────────────────────────────────────────
  // VERSION HISTORY
  // ─────────────────────────────────────────────
  async listVersions(
    id: string
  ): Promise<DocumentVersions> {
    const { data } =
      await api.get<DocumentVersions>(
        `/documents/${id}/versions`
      )

    return data
  },

  async getVersionDownloadUrl(
    id: string,
    version: number
  ): Promise<DocumentUrlResult> {
    const { data } =
      await api.get<DocumentUrlResult>(
        `/documents/${id}/versions/${version}/download`
      )

    return data
  },

  async revertToVersion(
    id: string,
    version: number
  ): Promise<DocumentItem> {
    const { data } =
      await api.post<DocumentItem>(
        `/documents/${id}/versions/${version}/revert`
      )

    return data
  },
}
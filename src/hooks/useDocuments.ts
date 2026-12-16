import {
  useMutation,
  useQuery,
  useQueryClient,
  keepPreviousData,
} from "@tanstack/react-query"

import { toast } from "sonner"
import { getApiErrorMessage, isCancelledRequest } from "@/lib/errors"

import {
  documentService,
  type ListDocumentsParams,
  type UploadDocumentPayload,
} from "@/services/document.service"


// ============================================================
// DOCUMENT LIST
// ============================================================

export function useDocuments(
  params: ListDocumentsParams,
  options: { enabled?: boolean } = {}
) {
  return useQuery({
    queryKey: ["documents", params],
    queryFn: () => documentService.list(params),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  })
}


// ============================================================
// UPLOAD DOCUMENT
// ============================================================

export function useUploadDocument(
  onProgress?: (pct: number) => void
) {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: ({
      signal,
      ...p
    }: UploadDocumentPayload & { signal?: AbortSignal }) =>
      documentService.upload(
        p,
        onProgress,
        signal
      ),

    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["documents"],
      })

      qc.invalidateQueries({
        queryKey: ["dashboard"],
      })

      toast.success(
        "Document uploaded"
      )
    },

    onError: (e: unknown) => {
      if (isCancelledRequest(e)) {
        toast.info("Upload cancelled")
        return
      }
      toast.error(getApiErrorMessage(e, "Upload failed"))
    },
  })
}


// ============================================================
// DELETE DOCUMENT
// ============================================================

export function useDeleteDocument() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (
      id: string
    ) =>
      documentService.remove(id),

    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["documents"],
      })

      qc.invalidateQueries({
        queryKey: ["dashboard"],
      })

      toast.success(
        "Document deleted"
      )
    },

    onError: (e: unknown) => {
      toast.error(getApiErrorMessage(e, "Couldn't delete"))
    },
  })
}


// ============================================================
// BULK UPLOAD
// ============================================================

export function useBulkUpload(
  onProgress?: (pct: number) => void
) {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: ({
      files,
      categoryId,
      folderId,
      signal,
    }: {
      files: File[]
      categoryId?: string
      folderId?: string
      signal?: AbortSignal
    }) =>
      documentService.bulkUpload(
        files,
        categoryId,
        folderId,
        onProgress,
        signal
      ),

    onSuccess: (data) => {
      qc.invalidateQueries({
        queryKey: ["documents"],
      })

      qc.invalidateQueries({
        queryKey: ["dashboard"],
      })

      const uploaded =
        data.results.filter(
          (r) =>
            r.status === "uploaded"
        ).length

      const versioned =
        data.results.filter(
          (r) =>
            r.status === "versioned"
        ).length

      const dupes =
        data.results.filter(
          (r) =>
            r.status === "duplicate"
        ).length

      const failed =
        data.results.filter(
          (r) => r.status === "failed"
        )

      const parts: string[] = []
      if (uploaded) parts.push(`${uploaded} new`)
      if (versioned)
        parts.push(`${versioned} updated to new version`)
      if (dupes) parts.push(`${dupes} unchanged`)

      if (failed.length) {
        // Never report success when some files did not make it
        const names = failed
          .slice(0, 5)
          .map((r) =>
            r.message ? `${r.fileName} (${r.message})` : r.fileName,
          )
          .join(", ")
        const more =
          failed.length > 5
            ? ` and ${failed.length - 5} more`
            : ""

        const summary = `${failed.length} of ${data.results.length} file${
          data.results.length === 1 ? "" : "s"
        } failed: ${names}${more}`

        if (parts.length) {
          toast.warning(`${parts.join(", ")}. ${summary}`)
        } else {
          toast.error(summary)
        }
        return
      }

      if (parts.length) {
        toast.success(parts.join(", "))
      } else {
        toast.info("No files were uploaded")
      }
    },

    onError: (e: unknown) => {
      if (isCancelledRequest(e)) {
        toast.info("Upload cancelled")
        return
      }
      toast.error(getApiErrorMessage(e, "Bulk upload failed"))
    },
  })
}


// ============================================================
// REPROCESS DOCUMENT
// ============================================================

export function useReprocessDocument() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: (
      id: string
    ) =>
      documentService.reprocess(id),

    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["documents"],
      })

      toast.success(
        "Re-processing started — it'll be searchable shortly"
      )
    },

    onError: (e: unknown) => {
      toast.error(getApiErrorMessage(e, "Couldn't re-process"))
    },
  })
}


// ============================================================
// DOWNLOAD DOCUMENT
//
// IMPORTANT:
//
// This requests:
//
// /documents/:id/download?download=true
//
// The backend then creates a Supabase signed URL
// with the filename as the download parameter.
//
// We DO NOT add target="_blank" here.
// That was causing the browser to open the file instead
// of treating it as a download.
// ============================================================

export async function downloadDocument(
  id: string
) {
  try {
    const {
      url,
    } =
      await documentService.getDirectDownloadUrl(
        id
      )

    /*
     * Navigate directly to the signed download URL.
     *
     * The Supabase signed URL now contains the
     * download instruction generated by the backend.
     */
    window.location.href = url

  } catch (error: unknown) {
    toast.error(getApiErrorMessage(error, "Couldn't download document"))
  }
}


// ============================================================
// VERSION HISTORY
// ============================================================

export function useDocumentVersions(
  id: string | null
) {
  return useQuery({
    queryKey: ["document-versions", id],
    queryFn: () =>
      documentService.listVersions(id as string),
    enabled: Boolean(id),
  })
}


export function useRevertVersion() {
  const qc = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      version,
    }: {
      id: string
      version: number
    }) =>
      documentService.revertToVersion(id, version),

    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ["documents"] })
      qc.invalidateQueries({ queryKey: ["dashboard"] })
      qc.invalidateQueries({
        queryKey: ["document-versions", variables.id],
      })

      toast.success(
        `Restored version ${variables.version} — re-processing for AI search`
      )
    },

    onError: (e: unknown) => {
      toast.error(getApiErrorMessage(e, "Couldn't restore that version"))
    },
  })
}


/**
 * Download a specific version of a document.
 *
 * The current version resolves to the live file;
 * older versions resolve to their archived copy.
 */
export async function downloadDocumentVersion(
  id: string,
  version: number
) {
  try {
    const { url } =
      await documentService.getVersionDownloadUrl(
        id,
        version
      )

    window.location.href = url
  } catch (error: unknown) {
    toast.error(getApiErrorMessage(error, "Couldn't download this version"))
  }
}
/**
 * Upload limits. Keep these in sync with the API
 * (MAX_FILE_SIZE_MB and the bulk upload file count).
 */
export const MAX_UPLOAD_MB = 25

export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024

export const BULK_UPLOAD_MAX_FILES = 10

export interface UploadLimits {
  maxMb: number
  maxBytes: number
  /** Most files in one bulk upload. */
  maxFiles: number
}

export const DEFAULT_UPLOAD_LIMITS: UploadLimits = {
  maxMb: MAX_UPLOAD_MB,
  maxBytes: MAX_UPLOAD_BYTES,
  maxFiles: BULK_UPLOAD_MAX_FILES,
}

const positive = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? v : undefined

/**
 * Limits reported by the API (/settings/system), falling back to the
 * values above for anything missing or invalid.
 */
export function resolveUploadLimits(
  info?: {
    maxFileSizeMb?: unknown
    bulkUploadMaxFiles?: unknown
    maxFiles?: unknown
  } | null,
): UploadLimits {
  const maxMb = positive(info?.maxFileSizeMb) ?? MAX_UPLOAD_MB
  const maxFiles = Math.floor(
    positive(info?.bulkUploadMaxFiles) ??
      positive(info?.maxFiles) ??
      BULK_UPLOAD_MAX_FILES,
  )
  return { maxMb, maxBytes: maxMb * 1024 * 1024, maxFiles: maxFiles || 1 }
}

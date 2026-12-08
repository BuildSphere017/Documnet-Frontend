import { isAxiosError } from "axios"

/**
 * Turn any thrown value into a message that is safe to show to the user.
 * Prefers the API's own `message`, then a status-specific default.
 */
export function getApiErrorMessage(error: unknown, fallback = "Something went wrong"): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as { message?: unknown } | undefined

    if (typeof data?.message === "string" && data.message.trim()) {
      return data.message
    }

    if (error.code === "ERR_CANCELED") return "Request cancelled"
    if (!error.response) return "Can't reach the server. Check your connection."
    if (error.response.status === 413) return "File is too large"
    if (error.response.status === 403) return "You don't have permission to do that"

    return fallback
  }

  if (error instanceof Error && error.message) return error.message

  return fallback
}

/** True when a request was aborted on purpose (new query, unmount). */
export function isCancelledRequest(error: unknown): boolean {
  return (
    (isAxiosError(error) && error.code === "ERR_CANCELED") ||
    (error instanceof DOMException && error.name === "AbortError")
  )
}

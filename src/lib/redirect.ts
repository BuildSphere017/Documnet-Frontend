/**
 * Returns `raw` when it is a safe same-origin path to send the user to
 * after signing in, otherwise null. Only relative paths starting with a
 * single "/" are allowed ("//evil.com" and "/\evil.com" are other origins).
 */
export function safeNextPath(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null
  if (!raw.startsWith("/")) return null
  if (raw.startsWith("//") || raw.startsWith("/\\")) return null
  // Control characters (incl. tabs/newlines browsers strip) are never valid.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(raw)) return null
  // Sending someone back to the login page would just loop.
  if (raw === "/login" || raw.startsWith("/login?") || raw.startsWith("/login/"))
    return null
  return raw
}

/** The login URL that returns to `path` (path + search) afterwards. */
export function loginUrlWithNext(path: string): string {
  const next = safeNextPath(path)
  return next && next !== "/"
    ? `/login?${new URLSearchParams({ next })}`
    : "/login"
}

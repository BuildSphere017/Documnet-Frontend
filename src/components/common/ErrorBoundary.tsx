import { Component, type ErrorInfo, type ReactNode } from "react"
import { AlertTriangle, RotateCw } from "lucide-react"
import { Button } from "@/components/ui/button"

const CHUNK_RELOAD_KEY = "dms.chunkReloadAt"

/** A lazy-loaded page failed to download, usually after a redeploy. */
function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError/i.test(
    message
  )
}

interface Props {
  children: ReactNode
  /**
   * Render the fallback inside the page area (e.g. around one route in the
   * app layout) instead of taking over the whole screen.
   */
  inline?: boolean
}

interface State {
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ui] Unhandled render error:", error, info.componentStack)

    // After a redeploy, old page chunks no longer exist. Reload once to get
    // the new build; the timestamp stops a reload loop if it keeps failing.
    if (isChunkLoadError(error)) {
      const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) ?? 0)
      if (Date.now() - last > 10_000) {
        sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()))
        window.location.reload()
      }
    }
  }

  render() {
    if (!this.state.error) return this.props.children

    const chunkError = isChunkLoadError(this.state.error)

    if (this.props.inline) {
      return (
        <div
          role="alert"
          className="flex flex-col items-center justify-center rounded-2xl border border-destructive/25 bg-destructive/5 px-6 py-16 text-center"
        >
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-foreground">
            {chunkError ? "A new version is available" : "This page hit a problem"}
          </h2>
          <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
            {chunkError
              ? "The app was updated while you were using it. Reload to continue."
              : "The rest of the app still works. Try again, or reload the page."}
          </p>
          <div className="mt-5 flex gap-2">
            {!chunkError && (
              <Button variant="outline" size="sm" onClick={() => this.setState({ error: null })}>
                Try again
              </Button>
            )}
            <Button size="sm" onClick={() => window.location.reload()}>
              <RotateCw className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
              Reload page
            </Button>
          </div>
        </div>
      )
    }

    return (
      <div
        role="alert"
        className="flex min-h-screen items-center justify-center bg-background px-6"
      >
        <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>

          <h1 className="text-lg font-semibold text-foreground">
            {chunkError ? "A new version is available" : "Something went wrong"}
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            {chunkError
              ? "The app was updated while you were using it. Reload to continue."
              : "This page hit an unexpected error. Reloading usually fixes it."}
          </p>

          <Button className="mt-6" onClick={() => window.location.reload()}>
            <RotateCw className="mr-2 h-4 w-4" aria-hidden="true" />
            Reload page
          </Button>
        </div>
      </div>
    )
  }
}

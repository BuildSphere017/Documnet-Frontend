import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ErrorBoundary } from "@/components/common/ErrorBoundary"
import { ErrorState } from "@/components/common/ErrorState"

function Thrower({ error }: { error: Error }): never {
  throw error
}

describe("ErrorBoundary", () => {
  it("renders children when nothing fails", () => {
    render(
      <ErrorBoundary>
        <p>all good</p>
      </ErrorBoundary>,
    )
    expect(screen.getByText("all good")).toBeInTheDocument()
  })

  it("shows a friendly fallback instead of a blank page", () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    render(
      <ErrorBoundary>
        <Thrower error={new Error("render crash")} />
      </ErrorBoundary>,
    )
    expect(screen.getByRole("alert")).toHaveTextContent("Something went wrong")
    expect(screen.getByRole("button", { name: /reload page/i })).toBeInTheDocument()
  })

  it("explains failed page chunks as a new version and guards against reload loops", () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const chunkError = new Error("Failed to fetch dynamically imported module: /assets/Docs.js")

    render(
      <ErrorBoundary>
        <Thrower error={chunkError} />
      </ErrorBoundary>,
    )

    expect(screen.getByText("A new version is available")).toBeInTheDocument()
    const stamp = sessionStorage.getItem("dms.chunkReloadAt")
    expect(stamp).not.toBeNull()

    // A second failure right away must not reset the timestamp (no reload loop).
    render(
      <ErrorBoundary>
        <Thrower error={chunkError} />
      </ErrorBoundary>,
    )
    expect(sessionStorage.getItem("dms.chunkReloadAt")).toBe(stamp)
  })
})

describe("ErrorState", () => {
  it("shows the title and a readable message", () => {
    render(<ErrorState title="Couldn't load documents" error={new Error("Server is down")} />)
    expect(screen.getByText("Couldn't load documents")).toBeInTheDocument()
    expect(screen.getByText("Server is down")).toBeInTheDocument()
  })

  it("calls onRetry when Try again is clicked", async () => {
    const onRetry = vi.fn()
    render(<ErrorState onRetry={onRetry} />)
    await userEvent.click(screen.getByRole("button", { name: /try again/i }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it("disables the button while retrying", () => {
    render(<ErrorState onRetry={() => {}} retrying />)
    expect(screen.getByRole("button", { name: /retrying/i })).toBeDisabled()
  })

  it("hides the retry button when there is no handler", () => {
    render(<ErrorState />)
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })
})

describe("ErrorBoundary (inline)", () => {
  it("shows the fallback in place and can try again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    let fail = true
    function MaybeThrow() {
      if (fail) throw new Error("page crash")
      return <p>page ok</p>
    }
    render(
      <div>
        <nav>sidebar</nav>
        <ErrorBoundary inline>
          <MaybeThrow />
        </ErrorBoundary>
      </div>,
    )
    expect(screen.getByText("sidebar")).toBeInTheDocument()
    expect(screen.getByRole("alert")).toHaveTextContent("This page hit a problem")

    fail = false
    await userEvent.click(screen.getByRole("button", { name: /try again/i }))
    expect(screen.getByText("page ok")).toBeInTheDocument()
  })
})

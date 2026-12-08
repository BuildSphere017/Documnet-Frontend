import { beforeEach, describe, expect, it, vi } from "vitest"
import { act, render, screen, waitFor } from "@testing-library/react"
import { AuthProvider, useAuth } from "@/context/AuthContext"
import { queryClient } from "@/lib/queryClient"
import { makeUser } from "./fixtures"

const authService = vi.hoisted(() => ({
  me: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
}))
vi.mock("@/services/auth.service", () => ({ authService }))

let auth: ReturnType<typeof useAuth>

function Probe() {
  auth = useAuth()
  return (
    <div>
      {auth.isLoading ? "loading" : auth.user ? `user:${auth.user.username}` : "signed-out"}
    </div>
  )
}

function renderProvider() {
  return render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  )
}

describe("AuthProvider", () => {
  beforeEach(() => {
    Object.values(authService).forEach((m) => m.mockReset())
  })

  it("restores the session from /auth/me", async () => {
    authService.me.mockResolvedValue(makeUser({ username: "rishabh" }))
    renderProvider()
    expect(screen.getByText("loading")).toBeInTheDocument()
    expect(await screen.findByText("user:rishabh")).toBeInTheDocument()
  })

  it("treats a failed /auth/me as signed out", async () => {
    authService.me.mockRejectedValue(new Error("401"))
    renderProvider()
    expect(await screen.findByText("signed-out")).toBeInTheDocument()
  })

  it("never stores a token in localStorage", async () => {
    authService.me.mockRejectedValue(new Error("401"))
    authService.login.mockResolvedValue({ user: makeUser(), accessToken: "secret-token" })
    renderProvider()
    await screen.findByText("signed-out")

    await act(() => auth.login("test", "pw"))

    expect(JSON.stringify({ ...localStorage })).not.toContain("secret-token")
  })

  it("login clears cached data from any previous user", async () => {
    authService.me.mockRejectedValue(new Error("401"))
    authService.login.mockResolvedValue({ user: makeUser({ username: "new" }) })
    queryClient.setQueryData(["documents"], ["previous user's doc"])
    renderProvider()
    await screen.findByText("signed-out")

    await act(() => auth.login("new", "pw"))

    expect(authService.login).toHaveBeenCalledWith("new", "pw")
    expect(queryClient.getQueryData(["documents"])).toBeUndefined()
    expect(screen.getByText("user:new")).toBeInTheDocument()
  })

  it("logout clears the cache and user even if the API call fails", async () => {
    authService.me.mockResolvedValue(makeUser())
    authService.logout.mockRejectedValue(new Error("network"))
    renderProvider()
    await screen.findByText("user:test")
    queryClient.setQueryData(["dashboard"], { secret: true })

    await act(() => auth.logout())

    expect(queryClient.getQueryData(["dashboard"])).toBeUndefined()
    await waitFor(() => expect(screen.getByText("signed-out")).toBeInTheDocument())
  })

  it("hasRole checks the current user's role", async () => {
    authService.me.mockResolvedValue(makeUser({ role: "MANAGER" }))
    renderProvider()
    await screen.findByText("user:test")
    expect(auth.hasRole("ADMIN", "MANAGER")).toBe(true)
    expect(auth.hasRole("ADMIN")).toBe(false)
  })

  it("useAuth throws outside the provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    expect(() => render(<Probe />)).toThrow("useAuth must be used within AuthProvider")
  })
})

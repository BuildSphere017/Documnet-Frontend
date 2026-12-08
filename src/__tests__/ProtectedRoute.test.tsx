import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { ProtectedRoute } from "@/routes/ProtectedRoute"
import type { Role } from "@/types"
import { makeUser } from "./fixtures"

const useAuth = vi.hoisted(() => vi.fn())
vi.mock("@/context/AuthContext", () => ({ useAuth }))
vi.mock("@/components/common/LoadingScreen", () => ({
  LoadingScreen: () => <div>loading-screen</div>,
}))

function renderAt(path: string, roles?: Role[]) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<div>login-page</div>} />
        <Route path="/" element={<div>home-page</div>} />
        <Route element={<ProtectedRoute roles={roles} />}>
          <Route path="/secret" element={<div>secret-page</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe("ProtectedRoute", () => {
  it("shows a loading screen while the session is restored", () => {
    useAuth.mockReturnValue({ user: null, isLoading: true })
    renderAt("/secret")
    expect(screen.getByText("loading-screen")).toBeInTheDocument()
  })

  it("sends signed-out users to /login", () => {
    useAuth.mockReturnValue({ user: null, isLoading: false })
    renderAt("/secret")
    expect(screen.getByText("login-page")).toBeInTheDocument()
    expect(screen.queryByText("secret-page")).not.toBeInTheDocument()
  })

  it("lets signed-in users through when no role is required", () => {
    useAuth.mockReturnValue({ user: makeUser(), isLoading: false })
    renderAt("/secret")
    expect(screen.getByText("secret-page")).toBeInTheDocument()
  })

  it("redirects users without the required role to the dashboard", () => {
    useAuth.mockReturnValue({ user: makeUser({ role: "SALES" }), isLoading: false })
    renderAt("/secret", ["ADMIN", "MANAGER"])
    expect(screen.getByText("home-page")).toBeInTheDocument()
  })

  it("allows users with a permitted role", () => {
    useAuth.mockReturnValue({ user: makeUser({ role: "MANAGER" }), isLoading: false })
    renderAt("/secret", ["ADMIN", "MANAGER"])
    expect(screen.getByText("secret-page")).toBeInTheDocument()
  })
})

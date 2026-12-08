import { beforeEach, describe, expect, it, vi } from "vitest"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios"
import LoginPage from "@/pages/auth/LoginPage"
import { makeUser } from "./fixtures"

const useAuth = vi.hoisted(() => vi.fn())
vi.mock("@/context/AuthContext", () => ({ useAuth }))

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock("sonner", () => ({ toast }))

function renderLogin(from?: string) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: "/login", state: from ? { from: { pathname: from } } : undefined }]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<div>dashboard-page</div>} />
        <Route path="/documents" element={<div>documents-page</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

async function fillAndSubmit(username: string, password: string) {
  await userEvent.type(screen.getByLabelText("Username"), username)
  await userEvent.type(screen.getByLabelText("Password"), password)
  await userEvent.click(screen.getByRole("button", { name: /sign in/i }))
}

describe("LoginPage", () => {
  const login = vi.fn()

  beforeEach(() => {
    login.mockReset()
    toast.success.mockReset()
    toast.error.mockReset()
    useAuth.mockReturnValue({ user: null, login })
  })

  it("validates empty fields without calling the API", async () => {
    renderLogin()
    await userEvent.click(screen.getByRole("button", { name: /sign in/i }))

    expect(await screen.findByText("Enter your username")).toBeInTheDocument()
    expect(screen.getByText("Enter your password")).toBeInTheDocument()
    expect(login).not.toHaveBeenCalled()
  })

  it("signs in and goes to the dashboard", async () => {
    login.mockResolvedValue(undefined)
    renderLogin()
    await fillAndSubmit("rishabh", "pw123")

    expect(login).toHaveBeenCalledWith("rishabh", "pw123")
    expect(await screen.findByText("dashboard-page")).toBeInTheDocument()
    expect(toast.success).toHaveBeenCalledWith("Signed in")
  })

  it("returns to the page the user originally asked for", async () => {
    login.mockResolvedValue(undefined)
    renderLogin("/documents")
    await fillAndSubmit("rishabh", "pw123")

    expect(await screen.findByText("documents-page")).toBeInTheDocument()
  })

  it("shows the server's message on wrong credentials", async () => {
    const config = { headers: new AxiosHeaders() }
    login.mockRejectedValue(
      new AxiosError("401", undefined, config, {}, {
        status: 401,
        statusText: "",
        data: { message: "Invalid username or password" },
        headers: {},
        config,
      } as AxiosResponse),
    )
    renderLogin()
    await fillAndSubmit("rishabh", "bad")

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Invalid username or password"))
    expect(screen.queryByText("dashboard-page")).not.toBeInTheDocument()
  })

  it("explains when the server can't be reached", async () => {
    login.mockRejectedValue(new AxiosError("Network Error", "ERR_NETWORK"))
    renderLogin()
    await fillAndSubmit("rishabh", "pw")

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("Can't reach the server")),
    )
  })

  it("toggles password visibility", async () => {
    renderLogin()
    const pw = screen.getByLabelText("Password")
    expect(pw).toHaveAttribute("type", "password")
    await userEvent.click(screen.getByRole("button", { name: "Show password" }))
    expect(pw).toHaveAttribute("type", "text")
  })

  it("redirects users who are already signed in", () => {
    useAuth.mockReturnValue({ user: makeUser(), login })
    renderLogin()
    expect(screen.getByText("dashboard-page")).toBeInTheDocument()
  })
})

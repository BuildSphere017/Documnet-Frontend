import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { isAxiosError } from "axios"
import { authService } from "@/services/auth.service"
import { queryClient } from "@/lib/queryClient"
import type { Role, User } from "@/types"

interface AuthContextValue {
  user: User | null
  isLoading: boolean
  /**
   * The session couldn't be checked (server unreachable / 5xx) even after
   * retrying. The user is NOT known to be signed out.
   */
  sessionError: unknown
  /** Check the session again, e.g. from a "Retry" button. */
  retrySession: () => void
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
  hasRole: (...roles: Role[]) => boolean
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

/** Waits between /auth/me attempts (Render cold starts can take a while). */
const SESSION_RETRY_DELAYS_MS = [1000, 2000, 4000]

/** 401 (no / expired / revoked session, disabled account) or 403 = signed out. */
function isSignedOutError(error: unknown) {
  if (!isAxiosError(error)) return false
  const status = error.response?.status
  return status === 401 || status === 403
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function AuthProvider({
  children,
  retryDelays = SESSION_RETRY_DELAYS_MS,
}: {
  children: ReactNode
  /** Override for tests. */
  retryDelays?: number[]
}) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [sessionError, setSessionError] = useState<unknown>(null)
  const checkId = useRef(0)

  // Restore the session from the httpOnly cookie. Only an auth failure
  // means "signed out"; network errors and 5xx (e.g. the API waking up)
  // are retried, then reported so the user isn't logged out by mistake.
  const checkSession = useCallback(async () => {
    const id = ++checkId.current

    for (let attempt = 0; ; attempt++) {
      try {
        const me = await authService.me()
        if (id !== checkId.current) return
        setUser(me)
        break
      } catch (error) {
        if (id !== checkId.current) return
        if (isSignedOutError(error)) {
          setUser(null)
          break
        }
        if (attempt >= retryDelays.length) {
          setSessionError(error)
          break
        }
        await wait(retryDelays[attempt])
        if (id !== checkId.current) return
      }
    }

    setIsLoading(false)
  }, [retryDelays])

  useEffect(() => {
    void checkSession()
    // Only on start-up; Retry calls checkSession directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const retrySession = useCallback(() => {
    setIsLoading(true)
    setSessionError(null)
    void checkSession()
  }, [checkSession])

  const login = async (username: string, password: string) => {
    // The backend sets the session cookie; the token never reaches JS.
    const { user } = await authService.login(username, password)
    // A login supersedes any session check still in progress.
    checkId.current++
    // Never show a previous user's cached data to the new user
    queryClient.clear()
    setSessionError(null)
    setIsLoading(false)
    setUser(user)
  }

  const logout = async () => {
    try {
      await authService.logout()
    } catch {
      // Still sign out locally if the server call fails (e.g. the
      // session was already revoked).
    } finally {
      queryClient.clear()
      setUser(null)
    }
  }

  const hasRole = (...roles: Role[]) => (user ? roles.includes(user.role) : false)

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        sessionError,
        retrySession,
        login,
        logout,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used within AuthProvider")
  return ctx
}

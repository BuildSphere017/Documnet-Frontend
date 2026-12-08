import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { authService } from "@/services/auth.service"
import { queryClient } from "@/lib/queryClient"
import type { Role, User } from "@/types"

interface AuthContextValue {
  user: User | null
  isLoading: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
  hasRole: (...roles: Role[]) => boolean
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // Restore the session from the httpOnly cookie (401 = signed out).
  useEffect(() => {
    authService.me()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setIsLoading(false))
  }, [])

  const login = async (username: string, password: string) => {
    // The backend sets the session cookie; the token never reaches JS.
    const { user } = await authService.login(username, password)
    // Never show a previous user's cached data to the new user
    queryClient.clear()
    setUser(user)
  }

  const logout = async () => {
    try {
      await authService.logout()
    } catch {
      // Still sign out locally if the server call fails
    } finally {
      queryClient.clear()
      setUser(null)
    }
  }

  const hasRole = (...roles: Role[]) => (user ? roles.includes(user.role) : false)

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, hasRole }}>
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

import { Navigate, Outlet, useLocation } from "react-router-dom"
import { CloudOff, RotateCw } from "lucide-react"
import { useAuth } from "@/context/AuthContext"
import { LoadingScreen } from "@/components/common/LoadingScreen"
import { Button } from "@/components/ui/button"
import type { Role } from "@/types"

export function ProtectedRoute({ roles }: { roles?: Role[] }) {
  const { user, isLoading, sessionError, retrySession } = useAuth()
  const location = useLocation()

  if (isLoading) return <LoadingScreen />
  // The server couldn't be reached: don't treat that as signed out.
  if (!user && sessionError) return <SessionErrorScreen onRetry={retrySession} />
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  return <Outlet />
}

function SessionErrorScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex min-h-screen items-center justify-center bg-background px-6"
    >
      <div className="w-full max-w-md rounded-2xl border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <CloudOff className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-semibold text-foreground">
          Can't reach the server
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The server may be starting up or your connection dropped. You're
          still signed in — try again in a moment.
        </p>
        <Button className="mt-6" onClick={onRetry}>
          <RotateCw className="mr-2 h-4 w-4" aria-hidden="true" />
          Retry
        </Button>
      </div>
    </div>
  )
}

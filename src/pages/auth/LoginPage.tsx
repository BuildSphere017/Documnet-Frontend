import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import {
  Navigate,
  useNavigate,
  useLocation,
  useSearchParams,
} from "react-router-dom"
import { Loader2, Eye, EyeOff, User, Lock, Info } from "lucide-react"
import { toast } from "sonner"
import { isAxiosError } from "axios"
import { getApiErrorMessage } from "@/lib/errors"
import { safeNextPath } from "@/lib/redirect"
import { useAuth } from "@/context/AuthContext"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import logo from "@/assets/logo.png"

const schema = z.object({
  username: z.string().min(1, "Enter your username"),
  password: z.string().min(1, "Enter your password"),
})

type FormValues = z.infer<typeof schema>

/** Messages other pages can show here via ?notice=… (survives redirects). */
const NOTICES: Record<string, string> = {
  "password-changed": "Password changed — please sign in again",
}

interface LoginLocationState {
  from?: { pathname: string; search?: string; hash?: string }
}

/** Where to go after signing in: ?next, then the page that sent us here. */
function redirectTarget(
  next: string | null,
  state: LoginLocationState | null,
): string {
  const fromNext = safeNextPath(next)
  if (fromNext) return fromNext

  const from = state?.from
  if (from?.pathname) {
    const path = `${from.pathname}${from.search ?? ""}${from.hash ?? ""}`
    return safeNextPath(path) ?? "/"
  }

  return "/"
}

/**
 * Optional photo for the left panel: put a file at public/login-hero.jpg.
 * Until then (or if it fails to load) a brand illustration is shown.
 */
const HERO_IMAGE = "/login-hero.jpg"

/** Faint isometric-cube line pattern for the page background. */
const CUBE_PATTERN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='98' viewBox='0 0 56 98'%3E%3Cpath d='M28 0 56 16v32L28 64 0 48V16zM28 64v34M0 16l28 16 28-16M28 32v32' fill='none' stroke='%2394a3b8' stroke-opacity='.28' stroke-width='1'/%3E%3C/svg%3E\")"

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [showPw, setShowPw] = useState(false)

  const notice = NOTICES[searchParams.get("notice") ?? ""]
  useEffect(() => {
    // A fixed id so a re-run (StrictMode) doesn't show it twice.
    if (notice) toast.info(notice, { id: "login-notice" })
  }, [notice])
  const [heroFailed, setHeroFailed] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
  })

  const onSubmit = async (values: FormValues) => {
    try {
      await login(values.username, values.password)

      const to = redirectTarget(
        searchParams.get("next"),
        location.state as LoginLocationState | null,
      )

      toast.success("Signed in")
      navigate(to, { replace: true })
    } catch (err: unknown) {
      if (isAxiosError(err) && err.response) {
        toast.error(
          getApiErrorMessage(err, "That username or password didn't match"),
        )
      } else {
        toast.error(
          "Can't reach the server. Check that the backend is running and VITE_API_URL is correct.",
        )
      }
    }
  }

  if (user) {
    return <Navigate to="/" replace />
  }

  return (
    <div
      className="flex min-h-screen w-full items-center justify-center bg-slate-50 px-4 py-10 text-foreground dark:bg-background"
      style={{ backgroundImage: CUBE_PATTERN }}
    >
      <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl border border-border bg-card shadow-2xl shadow-slate-900/10 animate-in fade-in-0 zoom-in-95 duration-500 md:grid-cols-2">
        {/* ---------- Picture panel ---------- */}
        <div className="relative hidden min-h-[34rem] overflow-hidden bg-gradient-to-br from-[#123a8c] via-[#1d4fbf] to-[#0b2a66] md:block">
          {!heroFailed ? (
            <img
              src={HERO_IMAGE}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              onError={() => setHeroFailed(true)}
            />
          ) : (
            <HeroIllustration />
          )}
        </div>

        {/* ---------- Form panel ---------- */}
        <div className="flex flex-col justify-center px-8 py-10 sm:px-12">
          <div className="mb-10 flex justify-center">
            <div className="inline-flex rounded-lg dark:bg-white dark:px-3 dark:py-2">
              <img src={logo} alt="MAKPHALT" className="h-14 w-auto" />
            </div>
          </div>

          <div className="mb-6">
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">
              Login
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Sign in to your document workspace
            </p>
          </div>

          {notice && (
            <p
              role="status"
              className="mb-4 flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm text-foreground"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              {notice}
            </p>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="username" className="sr-only">
                Username
              </Label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex w-11 items-center justify-center border-r border-border text-muted-foreground">
                  <User className="h-4 w-4" />
                </span>
                <Input
                  id="username"
                  autoComplete="username"
                  placeholder="Username"
                  className="h-11 bg-background pl-14 placeholder:text-muted-foreground/70 focus-visible:ring-primary/30"
                  {...register("username")}
                />
              </div>
              {errors.username && (
                <p className="text-xs font-medium text-destructive">
                  {errors.username.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="sr-only">
                Password
              </Label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex w-11 items-center justify-center border-r border-border text-muted-foreground">
                  <Lock className="h-4 w-4" />
                </span>
                <Input
                  id="password"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Password"
                  className="h-11 bg-background pl-14 pr-12 placeholder:text-muted-foreground/70 focus-visible:ring-primary/30"
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center border-l border-border text-muted-foreground transition-colors hover:text-foreground"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs font-medium text-destructive">
                  {errors.password.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={isSubmitting}
              className="h-11 w-full text-sm font-semibold uppercase tracking-wide"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Sign in"}
            </Button>
          </form>

          <button
            type="button"
            onClick={() =>
              toast.info("Please ask your administrator to reset your password.")
            }
            className="mx-auto mt-4 text-sm font-medium text-primary hover:underline"
          >
            Forgot password?
          </button>

          <p className="mt-8 text-center text-xs text-muted-foreground">
            © {new Date().getFullYear()} M.K. Petro Products India Pvt. Ltd.
          </p>
        </div>
      </div>
    </div>
  )
}

/** Brand illustration used when no photo is provided: documents + search. */
function HeroIllustration() {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center p-10 text-white">
      <svg viewBox="0 0 320 240" className="w-full max-w-sm" aria-hidden="true">
        <rect x="60" y="40" width="130" height="165" rx="12" fill="white" opacity=".12" />
        <rect x="85" y="25" width="130" height="165" rx="12" fill="white" opacity=".2" />
        <rect x="110" y="10" width="130" height="165" rx="12" fill="white" />
        <rect x="128" y="34" width="70" height="8" rx="4" fill="#1d4fbf" />
        <rect x="128" y="54" width="94" height="6" rx="3" fill="#cbd5e1" />
        <rect x="128" y="68" width="86" height="6" rx="3" fill="#cbd5e1" />
        <rect x="128" y="82" width="94" height="6" rx="3" fill="#cbd5e1" />
        <rect x="128" y="104" width="60" height="22" rx="5" fill="#f97316" opacity=".9" />
        <rect x="128" y="136" width="94" height="6" rx="3" fill="#cbd5e1" />
        <rect x="128" y="150" width="70" height="6" rx="3" fill="#cbd5e1" />
        <circle cx="236" cy="170" r="34" fill="none" stroke="white" strokeWidth="10" />
        <line x1="260" y1="194" x2="292" y2="226" stroke="white" strokeWidth="12" strokeLinecap="round" />
      </svg>
      <p className="mt-8 text-center text-lg font-semibold">All your documents, one place</p>
      <p className="mt-1 text-center text-sm text-white/70">Search, preview and share in seconds.</p>
    </div>
  )
}

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { Navigate, useNavigate, useLocation } from "react-router-dom"
import {
  Loader2,
  Eye,
  EyeOff,
  ArrowRight,
} from "lucide-react"
import { toast } from "sonner"
import { isAxiosError } from "axios"
import { getApiErrorMessage } from "@/lib/errors"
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

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [showPw, setShowPw] = useState(false)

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

      const to =
        (location.state as { from?: { pathname: string } })?.from?.pathname ??
        "/"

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
    <div className="flex min-h-screen flex-col bg-muted/40 px-6 py-8 text-foreground">
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-[24rem] animate-in fade-in-0 slide-in-from-bottom-4 duration-500 ease-out">
            <div className="rounded-2xl border border-border bg-card p-8 shadow-xl shadow-slate-900/[0.06]">
              <div className="mb-7 inline-flex rounded-lg dark:bg-white dark:px-2.5 dark:py-1.5">
                <img src={logo} alt="MAKPHALT DMS" className="h-9 w-auto" />
              </div>

              <div className="mb-7">
                <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">
                  Welcome back
                </h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Sign in to your document workspace.
                </p>
              </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="username" className="text-foreground/80">
                Username
              </Label>

              <Input
                id="username"
                autoComplete="username"
                placeholder="e.g. rishabh"
                className="h-11 border-border bg-background placeholder:text-muted-foreground/60 focus-visible:ring-primary/30"
                {...register("username")}
              />

              {errors.username && (
                <p className="text-xs font-medium text-destructive">
                  {errors.username.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-foreground/80">
                Password
              </Label>

              <div className="relative">
                <Input
                  id="password"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="h-11 pr-11 border-border bg-background placeholder:text-muted-foreground/60 focus-visible:ring-primary/30"
                  {...register("password")}
                />

                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? "Hide password" : "Show password"}
                  className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {showPw ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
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
              className="group mt-2 h-11 w-full shadow-sm"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Sign in
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </Button>
          </form>

              <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground">
                Forgot your password or need access?
                <br />
                Ask your administrator to reset it or create your account.
              </p>
            </div>
          </div>
        </div>
    </div>
  )
}
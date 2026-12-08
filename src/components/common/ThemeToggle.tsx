import { Moon, Sun } from "lucide-react"
import { useTheme } from "@/context/ThemeProvider"
import { cn } from "@/lib/utils"

/** A premium segmented sun/moon pill that slides between light and dark. */
export function ThemeToggle() {
  const { resolved, setTheme } = useTheme()
  const isDark = resolved === "dark"

  return (
    <button
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className="focus-ring relative flex h-9 w-[4.25rem] items-center rounded-full border border-border bg-muted/60 p-1 transition-colors hover:bg-muted"
    >
      {/* sliding knob — plain CSS transition, so the always-loaded shell
          doesn't need an animation library */}
      <span
        className={cn(
          "absolute left-1 z-10 flex h-7 w-7 items-center justify-center rounded-full shadow-sm",
          "transition-[transform,background-color,color] duration-300 [transition-timing-function:cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none",
          isDark
            ? "translate-x-[1.975rem] bg-primary text-primary-foreground"
            : "translate-x-0 bg-white text-flame",
        )}
      >
        <span
          key={isDark ? "moon" : "sun"}
          className="animate-in fade-in-0 zoom-in-50 spin-in-[-30deg] duration-200 motion-reduce:animate-none"
        >
          {isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
        </span>
      </span>
      {/* faint track icons */}
      <span className="flex w-full items-center justify-between px-1.5 text-muted-foreground/50">
        <Sun className="h-3.5 w-3.5" />
        <Moon className="h-3.5 w-3.5" />
      </span>
    </button>
  )
}

import { useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Search, Sparkles } from "lucide-react"

import { Button } from "@/components/ui/button"

/**
 * The dashboard's primary action: one box for finding a document
 * (Enter → Documents) or asking the AI (Ask AI → AI Search).
 * Press "/" anywhere on the dashboard to focus it.
 */
export function DashboardSearch() {
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState("")
  const term = query.trim()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      const typing =
        target?.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "")
      if (typing) return
      e.preventDefault()
      inputRef.current?.focus()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const search = () => {
    if (term) navigate(`/documents?search=${encodeURIComponent(term)}`)
  }

  const askAi = () => {
    navigate(term ? `/ai-search?q=${encodeURIComponent(term)}` : "/ai-search")
  }

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        search()
      }}
      className="flex flex-col gap-2 sm:flex-row"
    >
      <div className="relative flex-1">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground"
        />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search documents or ask a question…"
          aria-label="Search documents or ask a question"
          className="h-12 w-full rounded-xl border border-input bg-card pl-12 pr-12 text-[15px] text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
        />
        <kbd
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-border bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground sm:block"
        >
          /
        </kbd>
      </div>

      <div className="flex gap-2">
        <Button type="submit" className="h-12 flex-1 rounded-xl px-5 sm:flex-none" disabled={!term}>
          Search
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-12 flex-1 gap-2 rounded-xl px-5 sm:flex-none"
          onClick={askAi}
        >
          <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
          Ask AI
        </Button>
      </div>
    </form>
  )
}

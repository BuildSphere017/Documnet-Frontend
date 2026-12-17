import { lazy, Suspense, useEffect, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import { Sparkles, X, Maximize2, SquarePen, Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useChatSession } from "@/hooks/useChatSession"
import { cn } from "@/lib/utils"

/*
 * The chat UI (messages, sources, voice input, preview) is only needed once
 * the panel opens, so it loads on demand; hovering or focusing the button
 * starts the download early so opening still feels instant.
 */
const loadChatThread = () => import("@/components/ai/ChatThread")
const ChatThread = lazy(() => loadChatThread().then((m) => ({ default: m.ChatThread })))

/**
 * Floating AI assistant. It shares one conversation with the
 * AI Search page's "Ask AI" tab (see ChatProvider).
 */
export function AIAssistant() {
  const [open, setOpen] = useState(false)
  // Keep the panel mounted briefly after closing so the exit animation plays.
  const [mounted, setMounted] = useState(false)
  const chat = useChatSession()
  const { pathname } = useLocation()

  useEffect(() => {
    if (open) {
      setMounted(true)
      return
    }
    const t = window.setTimeout(() => setMounted(false), 180)
    return () => window.clearTimeout(t)
  }, [open])

  // The AI Search page already shows the same chat full-size.
  if (pathname.startsWith("/ai-search")) return null

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        onPointerEnter={() => void loadChatThread()}
        onFocus={() => void loadChatThread()}
        className={cn(
          "fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-2xl shadow-lg transition-all hover:scale-105",
          "bg-gradient-to-br from-primary to-flame text-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30",
        )}
        aria-label={open ? "Close AI assistant" : "Open AI assistant"}
        aria-expanded={open}
        aria-controls="ai-assistant-panel"
      >
        <span className="relative h-6 w-6">
          <X
            className={cn(
              "absolute inset-0 h-6 w-6 transition-all duration-200",
              open ? "rotate-0 opacity-100" : "-rotate-90 opacity-0",
            )}
            aria-hidden
          />
          <Sparkles
            className={cn(
              "absolute inset-0 h-6 w-6 transition-all duration-200",
              open ? "rotate-90 opacity-0" : "rotate-0 opacity-100",
            )}
            aria-hidden
          />
        </span>

        {!open && chat.pending && (
          <span className="absolute -right-0.5 -top-0.5 h-3 w-3 animate-pulse rounded-full border-2 border-background bg-flame" aria-hidden />
        )}
      </button>

      {mounted && (
          <section
            id="ai-assistant-panel"
            role="dialog"
            aria-label="AI assistant"
            data-state={open ? "open" : "closed"}
            onKeyDown={(e) => {
              if (e.key === "Escape") setOpen(false)
            }}
            className={cn(
              "fixed bottom-24 right-5 z-40 flex h-[min(34rem,calc(100vh-8rem))] w-[calc(100vw-2.5rem)] max-w-sm flex-col overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-2xl",
              "duration-200 fill-mode-forwards",
              "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-bottom-5",
              "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=closed]:slide-out-to-bottom-5",
            )}
          >
            <header className="flex items-center gap-2.5 border-b border-border bg-gradient-to-r from-primary/10 to-flame/10 px-3.5 py-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-flame text-white">
                <Sparkles className="h-4 w-4" />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">AI Assistant</p>
                <p className="truncate text-xs text-muted-foreground">Grounded in your documents</p>
              </div>

              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                onClick={chat.clear}
                disabled={chat.turns.length === 0 && !chat.scope && !chat.pending}
                aria-label="Start a new chat"
                title="New chat"
              >
                <SquarePen className="h-4 w-4" />
              </Button>

              <Button
                asChild
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                title="Open full screen"
              >
                <Link to="/ai-search?tab=chat" onClick={() => setOpen(false)} aria-label="Open the chat full screen">
                  <Maximize2 className="h-4 w-4" />
                </Link>
              </Button>
            </header>

            <Suspense
              fallback={
                <div className="flex flex-1 items-center justify-center text-muted-foreground" role="status">
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                  <span className="sr-only">Loading the assistant…</span>
                </div>
              }
            >
              <ChatThread compact className="flex-1" />
            </Suspense>
          </section>
      )}
    </>
  )
}

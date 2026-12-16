import { useEffect, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { toast } from "sonner"
import {
  ArrowRight,
  Clock,
  Download,
  Eye,
  FileText,
  History,
  Loader2,
  MessageSquareText,
  Search as SearchIcon,
  Sparkles,
  SquarePen,
  X,
} from "lucide-react"

import { PageHeader } from "@/components/common/PageHeader"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { MatchBadges } from "@/components/ai/MatchBadges"
import { Skeleton } from "@/components/ui/skeleton"
import { ChatThread } from "@/components/ai/ChatThread"
import { PreviewModal } from "@/components/common/PreviewModal"
import { ErrorState } from "@/components/common/ErrorState"
import {
  VersionHistoryDialog,
  type VersionHistoryTarget,
} from "@/components/documents/VersionHistoryDialog"

import { useAiSearch } from "@/hooks/useAiSearch"
import { looksLikeQuestion, useChatSession } from "@/hooks/useChatSession"
import { downloadDocument, useDocuments } from "@/hooks/useDocuments"
import { useDebounce } from "@/hooks/useDebounce"
import { useRecentSearches, useClearSearches } from "@/hooks/useSearchHistory"
import { useAuth } from "@/context/AuthContext"
import { cn } from "@/lib/utils"
import { VoiceInput } from "@/components/ai/VoiceInput"
import type { RecentSearch } from "@/services/search.service"

const EXAMPLES = [
  "What is the shelf life of MAK Premix?",
  "Show approval documents for HPGCL",
  "Which documents mention bitumen pricing?",
  "MAK Bitupoxy TDS",
]

type SubmitMode = "auto" | "ask" | "search"

interface PreviewDocument {
  id: string
  title: string
  fileType?: string
}

/**
 * One box for everything:
 *  - while typing: instant matches by title / file name / keyword;
 *  - Enter: ranked document results, plus an AI answer when the text
 *    reads like a question; "Ask AI" always asks.
 * The answer is the shared conversation (also in the floating assistant),
 * so follow-ups continue below it.
 *
 * URL parameters:
 *  - `q`                     prefill and run
 *  - `documentId` + `title`  limit answers to that document
 */
export default function AISearchPage() {
  const [params, setParams] = useSearchParams()
  const chat = useChatSession()
  const { setScope } = chat

  const urlQuery = params.get("q") ?? ""
  const [query, setQuery] = useState(urlQuery)
  const [submitted, setSubmitted] = useState("")
  const [preview, setPreview] = useState<PreviewDocument | null>(null)
  const [versionsFor, setVersionsFor] = useState<VersionHistoryTarget | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const conversationRef = useRef<HTMLDivElement>(null)

  const { hasRole } = useAuth()
  const isAdmin = hasRole("ADMIN")

  const search = useAiSearch()
  const { mutate: runSearch } = search
  const { send } = chat

  // Instant matches while typing (cheap keyword search, not the AI).
  const debounced = useDebounce(query.trim(), 250)
  const typing = debounced.length >= 2 && debounced !== submitted
  const quick = useDocuments({ q: debounced, pageSize: 6 }, { enabled: typing })

  // Last query run, so the ?q= effect does not run it twice.
  const lastRunRef = useRef<string | null>(null)

  const submit = (raw: string, mode: SubmitMode = "auto") => {
    const value = raw.trim()
    if (!value) return

    setQuery(value)
    setSubmitted(value)
    lastRunRef.current = value

    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set("q", value)
        next.delete("tab")
        return next
      },
      { replace: true },
    )

    const ask = mode === "ask" || (mode === "auto" && looksLikeQuestion(value))

    if (mode !== "ask" || !chat.scope) runSearch(value)
    if (ask && chat.pending) {
      // One answer at a time: say so rather than silently dropping it.
      toast.info(
        "The AI is still answering your last question. Wait for it or press Stop, then ask again.",
        { id: "chat-busy" },
      )
    } else if (ask) {
      send(value)
      // On phones, bring the answer into view.
      window.setTimeout(
        () => conversationRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
        50,
      )
    }
  }

  // Run whatever arrives in ?q= (links from the dashboard, Back/Forward).
  const submitRef = useRef(submit)
  submitRef.current = submit
  useEffect(() => {
    const q = urlQuery.trim()
    if (!q || lastRunRef.current === q) return
    lastRunRef.current = q
    submitRef.current(q)
  }, [urlQuery])

  // ?documentId=…&title=… → limit answers to that document, then tidy the URL.
  const scopedId = params.get("documentId")
  const scopedTitle = params.get("title")
  useEffect(() => {
    if (!scopedId) return
    setScope({ documentId: scopedId, title: scopedTitle?.trim() || "this document" })
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete("documentId")
        next.delete("title")
        next.delete("tab")
        return next
      },
      { replace: true },
    )
    inputRef.current?.focus()
  }, [scopedId, scopedTitle, setScope, setParams])

  const askAbout = (doc: { id: string; title: string }) => {
    setScope({ documentId: doc.id, title: doc.title })
    window.setTimeout(() => {
      conversationRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    }, 50)
  }

  const clearAll = () => {
    chat.clear()
    search.reset()
    setSubmitted("")
    setQuery("")
    lastRunRef.current = null
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete("q")
        return next
      },
      { replace: true },
    )
    inputRef.current?.focus()
  }

  const showConversation = chat.turns.length > 0 || chat.pending || !!chat.scope
  const showStart = !showConversation && !submitted && !typing
  const isQuestion = looksLikeQuestion(query)

  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageHeader
        title="Ask & search"
        subtitle="Search your documents or ask a question — answers come only from your library, with sources."
        actions={
          showConversation || submitted ? (
            <Button variant="outline" size="sm" onClick={clearAll} className="gap-1.5">
              <SquarePen className="h-4 w-4" />
              New search
            </Button>
          ) : undefined
        }
      />

      {/* ---------------- Search box ---------------- */}
      <form
        className="sticky top-2 z-10 rounded-2xl border border-border bg-card p-2 shadow-sm sm:p-2.5"
        onSubmit={(e) => {
          e.preventDefault()
          submit(query)
        }}
        role="search"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex min-w-0 flex-1 items-center">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && query) {
                  e.preventDefault()
                  setQuery("")
                }
              }}
              placeholder={
                chat.scope
                  ? `Ask about ${chat.scope.title}…`
                  : "Search documents or ask a question…"
              }
              aria-label="Search documents or ask a question"
              enterKeyHint="search"
              autoComplete="off"
              className="h-12 min-w-0 flex-1 rounded-xl bg-transparent pl-10 pr-2 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none sm:text-[0.9375rem]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("")
                  inputRef.current?.focus()
                }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Clear the search box"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <VoiceInput
              compact
              className="pr-1"
              onInterim={(text) => setQuery(text)}
              onFinal={(text, { autoSubmit }) => {
                setQuery(text)
                if (autoSubmit) submit(text)
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={!query.trim() || search.isPending}
              onClick={() => submit(query, "search")}
            >
              <SearchIcon className="h-4 w-4" />
              Search
            </Button>
            <Button
              type="button"
              variant="flame"
              className="h-11"
              disabled={!query.trim() || chat.pending}
              onClick={() => submit(query, "ask")}
            >
              {chat.pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Ask AI
            </Button>
          </div>
        </div>

        {query.trim() && (
          <p className="px-2 pt-1.5 text-[11px] text-muted-foreground">
            {isQuestion && chat.pending
              ? "Enter searches documents · the AI is still answering your last question"
              : `Enter ${isQuestion ? "searches and asks the AI" : "searches documents"}`}{" "}
            · Esc clears
          </p>
        )}
      </form>

      <div className="mt-5 space-y-6">
        {/* ---------------- Instant matches while typing ---------------- */}
        {typing && (
          <QuickMatches
            loading={quick.isFetching && !quick.data}
            items={quick.data?.items ?? []}
            total={quick.data?.total}
            query={debounced}
            onOpen={(doc) => setPreview(doc)}
            onSearchAll={() => submit(query, "search")}
          />
        )}

        {/* ---------------- AI answer / conversation ---------------- */}
        {showConversation && (
          <section ref={conversationRef} aria-label="AI answer" className="scroll-mt-24">
            <Card className="overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
                <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                  <Sparkles className="h-4 w-4 text-flame" />
                  AI answer
                </h2>
                {chat.turns.length > 0 && (
                  <Button variant="ghost" size="sm" className="h-8 gap-1.5 text-xs" onClick={chat.clear}>
                    <SquarePen className="h-3.5 w-3.5" />
                    New chat
                  </Button>
                )}
              </div>
              <ChatThread
                layout="page"
                showStarters={!!chat.scope}
                composerPlaceholder={chat.scope ? `Ask about ${chat.scope.title}…` : "Ask a follow-up question…"}
              />
            </Card>
          </section>
        )}

        {/* ---------------- Document results ---------------- */}
        {submitted && !typing && (
          <section aria-label="Matching documents" className="space-y-3">
            {search.isPending && (
              <div className="space-y-3" role="status" aria-label="Searching documents">
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} className="h-24 rounded-2xl" />
                ))}
              </div>
            )}

            {search.isError && !search.isPending && (
              <ErrorState compact title="Search failed" error={search.error} onRetry={() => submit(submitted, "search")} />
            )}

            {search.data && !search.isPending &&
              (search.data.results.length === 0 ? (
                <Card className="p-6 text-center text-sm text-muted-foreground">
                  No documents matched “{search.data.query}”.{" "}
                  {!looksLikeQuestion(search.data.query) && (
                    <>
                      Try different words, or{" "}
                      <button
                        type="button"
                        className="font-medium text-primary underline-offset-4 hover:underline"
                        onClick={() => submit(search.data!.query, "ask")}
                      >
                        ask the AI
                      </button>
                      .
                    </>
                  )}
                </Card>
              ) : (
                <>
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {search.data.results.length} document{search.data.results.length === 1 ? "" : "s"} for “
                    {search.data.query}”
                  </h2>

                  <ul className="space-y-3">
                    {search.data.results.map((r) => (
                      <li key={r.documentId}>
                        <Card className="p-3.5 transition-colors hover:border-primary/40 sm:p-4">
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              className="flex min-w-0 items-start gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              onClick={() => setPreview({ id: r.documentId, title: r.title, fileType: r.fileType })}
                            >
                              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                              <span className="min-w-0">
                                <span className="line-clamp-2 break-words font-semibold" title={r.title}>
                                  {r.title}
                                </span>
                                <span className="block truncate text-xs text-muted-foreground">{r.fileName}</span>
                              </span>
                            </button>

                            <MatchBadges relevance={r.relevance} reasons={r.reasons} confidence={r.confidence} />
                          </div>

                          {r.matchedParagraph && (
                            <p className="mt-2 line-clamp-3 rounded-lg bg-muted/50 p-2 text-sm text-muted-foreground">
                              …{r.matchedParagraph}…
                            </p>
                          )}

                          <div className="mt-3 flex flex-wrap gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setPreview({ id: r.documentId, title: r.title, fileType: r.fileType })}
                              aria-label={`Preview ${r.title}`}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Preview
                            </Button>

                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => downloadDocument(r.documentId)}
                              aria-label={`Download ${r.title}`}
                            >
                              <Download className="h-3.5 w-3.5" />
                              Download
                            </Button>

                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-primary"
                              onClick={() => askAbout({ id: r.documentId, title: r.title })}
                              aria-label={`Ask AI about ${r.title}`}
                            >
                              <MessageSquareText className="h-3.5 w-3.5" />
                              Ask about this
                            </Button>

                            {isAdmin && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setVersionsFor({ id: r.documentId, title: r.title })}
                                title="Version history"
                                aria-label={`Version history for ${r.title}`}
                              >
                                <History className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </Card>
                      </li>
                    ))}
                  </ul>
                </>
              ))}
          </section>
        )}

        {/* ---------------- Start state ---------------- */}
        {showStart && (
          <div className="space-y-5">
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">Try asking</p>
              <div className="flex flex-wrap gap-2">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => submit(ex)}
                    className="rounded-full border border-border bg-card px-3 py-1.5 text-left text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>

            <RecentSearches onSelect={(q) => submit(q)} />
          </div>
        )}
      </div>

      <PreviewModal
        docId={preview?.id ?? null}
        docTitle={preview?.title}
        fileType={preview?.fileType}
        onClose={() => setPreview(null)}
        onDownload={
          preview
            ? () => {
                downloadDocument(preview.id)
                setPreview(null)
              }
            : undefined
        }
      />

      <VersionHistoryDialog doc={versionsFor} onClose={() => setVersionsFor(null)} />
    </div>
  )
}

/* =========================================================
   INSTANT MATCHES
========================================================= */

function QuickMatches({
  loading,
  items,
  total,
  query,
  onOpen,
  onSearchAll,
}: {
  loading: boolean
  items: { id: string; title: string; fileName: string; fileType: string }[]
  total?: number
  query: string
  onOpen: (doc: PreviewDocument) => void
  onSearchAll: () => void
}) {
  return (
    <section aria-label="Quick matches" aria-live="polite">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Quick matches</h2>

      <Card className="divide-y divide-border overflow-hidden">
        {loading ? (
          <div className="space-y-2 p-3" role="status" aria-label="Looking for matches">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-9 rounded-lg" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">
            No title or file name matches “{query}”. Press Enter to search inside documents.
          </p>
        ) : (
          <>
            {items.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => onOpen({ id: doc.id, title: doc.title, fileType: doc.fileType })}
                className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none"
              >
                <FileText className="h-4 w-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium" title={doc.title}>
                    {doc.title}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{doc.fileName}</span>
                </span>
                <Eye className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            ))}
            <button
              type="button"
              onClick={onSearchAll}
              className={cn(
                "flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm font-medium text-primary",
                "transition-colors hover:bg-primary/5 focus-visible:bg-primary/5 focus-visible:outline-none",
              )}
            >
              <span>
                Search inside all documents{typeof total === "number" && total > items.length ? ` (${total} by name)` : ""}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </>
        )}
      </Card>
    </section>
  )
}

/* =========================================================
   RECENT SEARCHES
========================================================= */

function RecentSearches({ onSelect }: { onSelect: (q: string) => void }) {
  const { data } = useRecentSearches()
  const clear = useClearSearches()

  if (!data?.length) return null

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Clock className="h-3.5 w-3.5" />
          Recent searches
        </p>

        <button
          type="button"
          onClick={() => clear.mutate()}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          Clear
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(data as RecentSearch[]).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.query)}
            className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
          >
            <Clock className="h-3 w-3" />
            {item.query}
            {item.results > 0 && <span className="text-[10px] text-muted-foreground/60">({item.results})</span>}
          </button>
        ))}
      </div>
    </div>
  )
}

import { useState } from "react"
import {
  AlertCircle,
  Check,
  Copy,
  CornerDownRight,
  Download,
  Eye,
  FileText,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { AiCitation, AiFeedbackRating, AiSearchResult } from "@/services/ai.service"
import type { ChatTurn } from "@/hooks/useChatSession"
import { SourceChips } from "./SourceChips"
import { citedSources } from "./citations"
import { AnswerText } from "./AnswerText"

export interface OpenableDocument {
  id: string
  title: string
  fileType?: string
  /** Open a PDF at this page (from a citation). */
  page?: number | null
  /** Short passage to highlight / search for in the viewer. */
  highlight?: string
}

/** One message in the conversation (user question or AI answer). */
export function ChatMessage({
  turn,
  onOpen,
  onDownload,
  onRetry,
  onFollowup,
  onRate,
  retryDisabled,
  followupsDisabled,
  compact = false,
}: {
  turn: ChatTurn
  onOpen: (doc: OpenableDocument) => void
  onDownload: (documentId: string) => void
  onRetry: (turnId: string) => void
  onFollowup?: (question: string) => void
  onRate?: (turnId: string, rating: AiFeedbackRating, comment?: string) => void
  retryDisabled?: boolean
  followupsDisabled?: boolean
  compact?: boolean
}) {
  if (turn.role === "user") {
    return (
      <div className="flex justify-end">
        <div
          className={cn(
            "max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary text-primary-foreground",
            compact ? "px-3 py-2 text-sm" : "px-4 py-2.5 text-sm",
          )}
        >
          {turn.content}
        </div>
      </div>
    )
  }

  if (turn.error) {
    return (
      <div className="flex justify-start" role="alert">
        <div className="flex max-w-[90%] items-start gap-2 rounded-2xl rounded-bl-md border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-sm text-foreground">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <div className="min-w-0">
            <p>{turn.content}</p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="mt-2 h-7 gap-1.5 px-2.5 text-xs"
              onClick={() => onRetry(turn.id)}
              disabled={retryDisabled}
            >
              <RotateCcw className="h-3 w-3" />
              Try again
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const results = turn.results ?? []
  const citations = turn.citations ?? []

  const openCitation = (c: AiCitation) =>
    onOpen({
      id: c.documentId,
      title: c.title,
      fileType: results.find((r) => r.documentId === c.documentId)?.fileType,
      page: c.page,
      highlight: c.snippet,
    })

  const done = !turn.streaming
  const followups = turn.followups ?? []
  // List only the sources the answer actually cites.
  const shownSources = citedSources(turn.content, citations, done)

  return (
    <div className="flex justify-start gap-2.5">
      {!compact && (
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-flame/10 text-flame">
          <Sparkles className="h-3.5 w-3.5" />
        </div>
      )}

      <div
        className={cn(
          "group/msg min-w-0 max-w-[90%] rounded-2xl rounded-bl-md border border-border/60 bg-muted/60 text-foreground",
          compact ? "px-3 py-2" : "px-4 py-3",
        )}
      >
        <AnswerText
          text={turn.content}
          citations={citations}
          onOpenCitation={openCitation}
          streaming={turn.streaming}
          compact={compact}
        />

        {turn.errorNote ? (
          <div className="mt-2 flex flex-wrap items-center gap-2" role="alert">
            <p className="flex items-center gap-1.5 text-xs text-destructive">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {turn.errorNote}
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 gap-1.5 px-2.5 text-xs"
              onClick={() => onRetry(turn.id)}
              disabled={retryDisabled}
            >
              <RotateCcw className="h-3 w-3" />
              Try again
            </Button>
          </div>
        ) : (
          turn.stopped && (
            <p className="mt-1.5 text-[11px] italic text-muted-foreground">Stopped — the answer may be incomplete.</p>
          )
        )}

        <SourceChips citations={shownSources} onOpen={openCitation} compact={compact} />

        {done && results.length > 0 && (
          <MatchingDocuments results={results} onOpen={onOpen} onDownload={onDownload} compact={compact} />
        )}

        {done && followups.length > 0 && onFollowup && (
          <FollowupChips items={followups} onPick={onFollowup} disabled={followupsDisabled} compact={compact} />
        )}

        {done && (
          <div className="mt-2 flex flex-wrap items-center justify-end gap-1">
            {onRate && turn.question && !turn.stopped && (
              <FeedbackButtons turn={turn} onRate={onRate} />
            )}
            <CopyButton text={turn.content} />
          </div>
        )}
      </div>
    </div>
  )
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      toast.error("Couldn't copy to the clipboard")
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={copied ? "Answer copied" : "Copy answer"}
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      {copied ? "Copied" : "Copy"}
    </button>
  )
}

function MatchingDocuments({
  results,
  onOpen,
  onDownload,
  compact,
}: {
  results: AiSearchResult[]
  onOpen: (doc: OpenableDocument) => void
  onDownload: (documentId: string) => void
  compact: boolean
}) {
  // Under an answer, show only clearly relevant documents (best/strong),
  // but never fewer than 3. Older responses without tiers are shown as-is.
  const strong = results.filter((r) => r.relevance !== "related")
  const shown = strong.length >= 3 ? strong : results.slice(0, 3)

  return (
    <div className="mt-3 border-t border-border/60 pt-2.5">
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        Matching documents
      </p>

      <ul className="space-y-1.5">
        {shown.map((r) => (
          <li key={r.documentId} className="rounded-lg border border-border/60 bg-background/70 p-2">
            <div className="flex items-start gap-2">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold">{r.title}</p>
                <p className="truncate text-[11px] text-muted-foreground">{r.fileName}</p>
              </div>
              {r.relevance && r.relevance !== "related" && (
                <Badge
                  variant={r.relevance === "best" ? "success" : "secondary"}
                  className="shrink-0 text-[9px]"
                  title={r.reasons?.length ? `Matched by ${r.reasons.join(", ")}` : undefined}
                >
                  {r.relevance === "best" ? "Best match" : "Strong"}
                </Badge>
              )}
            </div>

            {!compact && r.matchedParagraph && (
              <p className="mt-1.5 line-clamp-2 rounded-md bg-muted/50 p-1.5 text-[11px] leading-relaxed text-muted-foreground">
                {r.matchedParagraph}
              </p>
            )}

            <div className="mt-1.5 flex gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 gap-1 px-2 text-xs text-primary"
                onClick={() => onOpen({ id: r.documentId, title: r.title, fileType: r.fileType })}
                aria-label={`Preview ${r.title}`}
              >
                <Eye className="h-3 w-3" />
                Preview
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 gap-1 px-2 text-xs text-primary"
                onClick={() => onDownload(r.documentId)}
                aria-label={`Download ${r.title}`}
              >
                <Download className="h-3 w-3" />
                Download
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

function FollowupChips({
  items,
  onPick,
  disabled,
  compact,
}: {
  items: string[]
  onPick: (question: string) => void
  disabled?: boolean
  compact: boolean
}) {
  return (
    <div className="mt-3 border-t border-border/60 pt-2.5">
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        Ask next
      </p>
      <ul className="flex flex-col gap-1.5">
        {items.map((q) => (
          <li key={q}>
            <button
              type="button"
              onClick={() => onPick(q)}
              disabled={disabled}
              className={cn(
                "flex w-full items-start gap-1.5 rounded-lg border border-border bg-background/80 text-left text-foreground transition-colors",
                "hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                "disabled:pointer-events-none disabled:opacity-50",
                compact ? "px-2 py-1 text-[11px]" : "px-2.5 py-1.5 text-xs",
              )}
            >
              <CornerDownRight className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
              <span>{q}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function FeedbackButtons({
  turn,
  onRate,
}: {
  turn: ChatTurn
  onRate: (turnId: string, rating: AiFeedbackRating, comment?: string) => void
}) {
  const [askComment, setAskComment] = useState(false)
  const [comment, setComment] = useState("")
  const rated = turn.feedback

  if (rated) {
    return (
      <span className="mr-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground" role="status">
        {rated === "up" ? <ThumbsUp className="h-3 w-3" /> : <ThumbsDown className="h-3 w-3" />}
        Thanks for the feedback
      </span>
    )
  }

  if (askComment) {
    return (
      <form
        className="flex w-full flex-col gap-1.5 sm:flex-row sm:items-center"
        onSubmit={(e) => {
          e.preventDefault()
          onRate(turn.id, "down", comment)
        }}
      >
        <label className="sr-only" htmlFor={`fb-${turn.id}`}>
          What was wrong with this answer? (optional)
        </label>
        <input
          id={`fb-${turn.id}`}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={1000}
          placeholder="What was wrong? (optional)"
          className="h-8 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          autoFocus
        />
        <div className="flex gap-1.5">
          <Button type="submit" size="sm" variant="outline" className="h-8 px-2.5 text-xs">
            Send
          </Button>
          <Button type="button" size="sm" variant="ghost" className="h-8 px-2 text-xs" onClick={() => setAskComment(false)}>
            Cancel
          </Button>
        </div>
      </form>
    )
  }

  const btn =
    "inline-flex items-center rounded-md p-1 text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

  return (
    <span className="mr-1 inline-flex items-center gap-0.5">
      <button type="button" className={btn} onClick={() => onRate(turn.id, "up")} aria-label="Good answer" title="Good answer">
        <ThumbsUp className="h-3.5 w-3.5" />
      </button>
      <button type="button" className={btn} onClick={() => setAskComment(true)} aria-label="Bad answer" title="Bad answer">
        <ThumbsDown className="h-3.5 w-3.5" />
      </button>
    </span>
  )
}

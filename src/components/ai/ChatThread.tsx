import { useEffect, useRef, useState } from "react"
import { FileText, Loader2, X } from "lucide-react"

import { PreviewModal } from "@/components/common/PreviewModal"
import { downloadDocument } from "@/hooks/useDocuments"
import { useChatSession } from "@/hooks/useChatSession"
import { cn } from "@/lib/utils"
import { ChatComposer } from "./ChatComposer"
import { ChatMessage, type OpenableDocument } from "./ChatMessage"
import { StarterQuestions } from "./StarterQuestions"

const EXTENSION_TYPES: Record<string, string> = {
  pdf: "PDF",
  png: "IMAGE",
  jpg: "IMAGE",
  jpeg: "IMAGE",
  gif: "IMAGE",
  webp: "IMAGE",
  svg: "IMAGE",
}

/** Citations don't carry a file type; fall back to the title's extension. */
function guessFileType(doc: OpenableDocument) {
  if (doc.fileType) return doc.fileType
  const ext = doc.title.split(".").pop()?.toLowerCase() ?? ""
  return EXTENSION_TYPES[ext]
}

/**
 * The whole conversation: optional "Asking about" pill, messages,
 * starter questions when empty, a loading indicator and the composer.
 * Used by both the floating assistant (compact) and the AI Search page.
 */
export function ChatThread({
  compact = false,
  className,
  layout = "panel",
  showStarters = true,
  composerPlaceholder,
}: {
  compact?: boolean
  className?: string
  /** "panel": fixed-height scrolling box. "page": grows with the page. */
  layout?: "panel" | "page"
  showStarters?: boolean
  composerPlaceholder?: string
}) {
  const chat = useChatSession()
  const [preview, setPreview] = useState<OpenableDocument | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickToBottomRef = useRef(true)

  // Follow the answer as it streams, unless the user scrolled up to read.
  useEffect(() => {
    const el = scrollRef.current
    if (layout !== "panel" || !el || !stickToBottomRef.current) return
    el.scrollTop = el.scrollHeight
  }, [chat.turns, chat.pending, layout])

  const onScroll = () => {
    const el = scrollRef.current
    if (!el) return
    stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
  }

  const empty = chat.turns.length === 0
  const lastTurn = chat.turns[chat.turns.length - 1]
  // Show "Searching…" only until the answer starts to appear.
  const searching = chat.pending && !(lastTurn?.role === "assistant" && lastTurn.streaming)

  // Screen readers hear one short message when an answer finishes, not
  // every streamed word. Empty while answering, so each new answer is
  // announced again.
  const announcement =
    !chat.pending && lastTurn?.role === "assistant"
      ? lastTurn.error
        ? "The answer failed"
        : lastTurn.errorNote
          ? "The answer was interrupted"
          : lastTurn.stopped
            ? "Answer stopped"
            : "Answer ready"
      : ""

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      {chat.scope && (
        <div className={cn("border-b border-border", compact ? "px-3 py-2" : "px-4 py-2.5")}>
          <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-primary/10 py-1 pl-2.5 pr-1 text-xs text-primary">
            <FileText className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              Asking about: <span className="font-semibold">{chat.scope.title}</span>
            </span>
            <button
              type="button"
              onClick={() => chat.setScope(null)}
              className="ml-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Stop limiting answers to this document"
              title="Search all documents"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        </div>
      )}

      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <div
        ref={scrollRef}
        onScroll={onScroll}
        className={cn(
          layout === "panel" && "flex-1 overflow-y-auto",
          compact ? "space-y-3 p-3" : "space-y-4 p-4 sm:p-5",
        )}
        aria-busy={chat.pending}
      >

        {empty && !chat.pending ? (
          showStarters ? (
            <StarterQuestions onPick={chat.send} scopedTitle={chat.scope?.title} compact={compact} />
          ) : null
        ) : (
          chat.turns.map((turn) => (
            <ChatMessage
              key={turn.id}
              turn={turn}
              compact={compact}
              onOpen={setPreview}
              onDownload={downloadDocument}
              onRetry={chat.retry}
              onFollowup={chat.send}
              onRate={chat.rate}
              retryDisabled={chat.pending}
              followupsDisabled={chat.pending}
            />
          ))
        )}

        {searching && (
          <div className="flex justify-start" role="status">
            <div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-border/60 bg-muted/60 px-3.5 py-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Searching your documents…
            </div>
          </div>
        )}

      </div>

      <div className={cn("border-t border-border", compact ? "p-2.5" : "p-3 sm:p-4")}>
        <ChatComposer
          pending={chat.pending}
          onSend={chat.send}
          onStop={chat.stop}
          compact={compact}
          placeholder={
            composerPlaceholder ??
            (chat.scope ? `Ask about ${chat.scope.title}…` : "Ask for a document or a question…")
          }
        />
        {!compact && (
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Enter to send · Shift+Enter for a new line · Answers come only from your documents
          </p>
        )}
      </div>

      <PreviewModal
        docId={preview?.id ?? null}
        docTitle={preview?.title}
        fileType={preview ? guessFileType(preview) : undefined}
        page={preview?.page}
        highlight={preview?.highlight}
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
    </div>
  )
}

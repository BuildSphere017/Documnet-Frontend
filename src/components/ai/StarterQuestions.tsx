import { Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"

const GENERAL_QUESTIONS = [
  "Show me the latest approval documents",
  "bitupoxy ka drying time kitna hai?",
  "Which documents mention bitumen pricing?",
  "L&T ka PO dikhao",
  "Find the test report for MAK Premix",
  "What is the coverage of MAK POLYKOTE?",
]

const DOCUMENT_QUESTIONS = [
  "Summarise this document",
  "What are the key dates and deadlines?",
  "List the main specifications or figures",
  "Are there any conditions or obligations?",
]

/** Empty-chat state: a short intro plus one-click example questions. */
export function StarterQuestions({
  onPick,
  scopedTitle,
  compact = false,
}: {
  onPick: (question: string) => void
  scopedTitle?: string
  compact?: boolean
}) {
  const questions = scopedTitle
    ? DOCUMENT_QUESTIONS
    : compact
      ? GENERAL_QUESTIONS.slice(0, 4)
      : GENERAL_QUESTIONS

  return (
    <div className="flex h-full flex-col items-center justify-center px-2 py-6 text-center">
      <div
        className={cn(
          "mb-3 flex items-center justify-center rounded-xl bg-flame/10 text-flame",
          compact ? "h-10 w-10" : "h-12 w-12",
        )}
      >
        <Sparkles className={compact ? "h-5 w-5" : "h-6 w-6"} />
      </div>

      <p className="font-medium text-foreground">
        {scopedTitle ? "Ask about this document" : "Ask anything about your documents"}
      </p>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">
        {scopedTitle
          ? `Answers come only from “${scopedTitle}”.`
          : "Answers come only from your library, with links to the sources."}
      </p>

      <div
        className={cn(
          "mt-4 grid w-full gap-2",
          compact ? "grid-cols-1" : "max-w-xl sm:grid-cols-2",
        )}
      >
        {questions.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => onPick(q)}
            className="rounded-xl border border-border bg-background/70 px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  )
}

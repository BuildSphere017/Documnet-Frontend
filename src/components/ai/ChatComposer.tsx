import { useState, type KeyboardEvent } from "react"
import { Send, Square } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { VoiceInput } from "./VoiceInput"

/**
 * Message box: Enter sends, Shift+Enter adds a new line. While an answer
 * is loading, sending is blocked and the button becomes "Stop".
 */
export function ChatComposer({
  pending,
  onSend,
  onStop,
  placeholder = "Ask about your documents…",
  compact = false,
}: {
  pending: boolean
  onSend: (text: string) => void
  onStop: () => void
  placeholder?: string
  compact?: boolean
}) {
  const [value, setValue] = useState("")

  const submit = () => {
    const text = value.trim()
    if (!text || pending) return
    onSend(text)
    setValue("")
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
  }

  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={onKeyDown}
        // Enter is blocked while answering; say why instead of doing nothing.
        placeholder={pending ? "Answering… press Stop to ask something else" : placeholder}
        aria-label="Ask the AI assistant"
        rows={1}
        className={cn(
          "max-h-32 min-h-0 flex-1 resize-none rounded-xl border border-input bg-background px-3 text-sm leading-5 text-foreground shadow-sm",
          "placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          "[field-sizing:content]",
          compact ? "py-2" : "py-2.5",
        )}
      />

      <VoiceInput
        compact={compact}
        disabled={pending}
        onInterim={(text) => setValue(text)}
        onFinal={(text, { autoSubmit }) => {
          if (autoSubmit && !pending) {
            onSend(text)
            setValue("")
          } else {
            setValue(text)
          }
        }}
      />

      {pending ? (
        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={onStop}
          className={cn("shrink-0 rounded-xl", compact ? "h-9 w-9" : "h-10 w-10")}
          aria-label="Stop generating"
          title="Stop"
        >
          <Square className="h-3.5 w-3.5 fill-current" />
        </Button>
      ) : (
        <Button
          type="submit"
          size="icon"
          disabled={!value.trim()}
          className={cn("shrink-0 rounded-xl", compact ? "h-9 w-9" : "h-10 w-10")}
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </Button>
      )}
    </form>
  )
}

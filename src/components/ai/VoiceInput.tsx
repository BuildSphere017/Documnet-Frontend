import { Check, ChevronDown, Mic, Square } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { VOICE_LANGS, useSpeechRecognition } from "@/hooks/useSpeechRecognition"
import { cn } from "@/lib/utils"

/**
 * Mic button + language / auto-send menu. Renders nothing when the
 * browser has no speech recognition (e.g. Firefox).
 *
 * onInterim receives the live transcript while speaking; onFinal receives
 * the final text and whether the user wants it sent automatically.
 */
export function VoiceInput({
  onInterim,
  onFinal,
  disabled = false,
  compact = false,
  className,
}: {
  onInterim?: (text: string) => void
  onFinal: (text: string, options: { autoSubmit: boolean }) => void
  disabled?: boolean
  compact?: boolean
  className?: string
}) {
  const voice = useSpeechRecognition({
    onInterim,
    onFinal,
    onError: (message) => toast.error(message),
  })

  if (!voice.supported) return null

  const current = VOICE_LANGS.find((l) => l.value === voice.lang) ?? VOICE_LANGS[0]
  const size = compact ? "h-9 w-9" : "h-10 w-10"

  return (
    <div className={cn("flex shrink-0 items-center", className)}>
      <Button
        type="button"
        size="icon"
        variant={voice.listening ? "flame" : "ghost"}
        onClick={voice.toggle}
        disabled={disabled && !voice.listening}
        aria-pressed={voice.listening}
        aria-label={voice.listening ? "Stop voice input" : `Speak your question (${current.label})`}
        title={voice.listening ? "Stop listening" : `Speak (${current.label})`}
        className={cn("relative rounded-xl", size)}
      >
        {voice.listening ? (
          <>
            <span className="absolute inset-0 rounded-xl bg-flame/40 motion-safe:animate-ping" aria-hidden />
            <Square className="relative h-3.5 w-3.5 fill-current" />
          </>
        ) : (
          <Mic className="h-4 w-4" />
        )}
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex h-8 items-center gap-0.5 rounded-md px-1.5 text-[11px] font-semibold text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`Voice input settings, language ${current.label}`}
          >
            {current.short}
            <ChevronDown className="h-3 w-3" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel>Voice language</DropdownMenuLabel>
          {VOICE_LANGS.map((option) => (
            <DropdownMenuItem
              key={option.value}
              onSelect={() => voice.setLang(option.value)}
              className="gap-2"
            >
              <Check
                className={cn("h-4 w-4", option.value === voice.lang ? "opacity-100" : "opacity-0")}
                aria-hidden
              />
              {option.label}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault()
              voice.setAutoSubmit(!voice.autoSubmit)
            }}
            className="gap-2"
            role="menuitemcheckbox"
            aria-checked={voice.autoSubmit}
          >
            <Check className={cn("h-4 w-4", voice.autoSubmit ? "opacity-100" : "opacity-0")} aria-hidden />
            Send when I stop speaking
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <span className="sr-only" aria-live="polite">
        {voice.listening ? `Listening in ${current.label}…` : ""}
      </span>
    </div>
  )
}

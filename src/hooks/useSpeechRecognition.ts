import { useCallback, useEffect, useRef, useState } from "react"

/**
 * Voice input with the browser's Web Speech API (Chrome, Edge, Safari).
 * Firefox has no SpeechRecognition, so `supported` is false there and the
 * mic button should be hidden.
 */

export type VoiceLang = "en-IN" | "hi-IN"

export const VOICE_LANGS: { value: VoiceLang; label: string; short: string }[] = [
  { value: "en-IN", label: "English (India)", short: "EN" },
  { value: "hi-IN", label: "हिन्दी (Hindi)", short: "हि" },
]

const LANG_KEY = "makphalt:voice-lang"
const AUTO_KEY = "makphalt:voice-autosubmit"

/* Minimal typings: SpeechRecognition isn't in every TS DOM lib. */
interface SpeechAlternativeLike {
  transcript: string
}
interface SpeechResultLike {
  isFinal: boolean
  0: SpeechAlternativeLike
}
export interface SpeechResultEventLike {
  resultIndex: number
  results: ArrayLike<SpeechResultLike>
}
export interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start(): void
  stop(): void
  abort(): void
  onresult: ((event: SpeechResultEventLike) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike

export function getSpeechRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/** User-facing message for a SpeechRecognition error code (null = ignore). */
export function voiceErrorMessage(code: string): string | null {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access is blocked. Allow the microphone for this site in your browser settings, then try again."
    case "no-speech":
      return "Didn't catch that. Tap the mic and try speaking again."
    case "audio-capture":
      return "No microphone was found. Check that one is connected."
    case "network":
      return "Voice input needs an internet connection."
    case "language-not-supported":
      return "This browser can't recognise the selected language. Try English."
    case "aborted":
      return null
    default:
      return "Voice input stopped unexpectedly. Please try again."
  }
}

function readLang(): VoiceLang {
  try {
    const saved = localStorage.getItem(LANG_KEY)
    if (saved === "en-IN" || saved === "hi-IN") return saved
  } catch {
    /* storage unavailable */
  }
  return "en-IN"
}

function readAutoSubmit(): boolean {
  try {
    return localStorage.getItem(AUTO_KEY) !== "false"
  } catch {
    return true
  }
}

export interface SpeechHandlers {
  /** Live text while speaking (final + interim words so far). */
  onInterim?: (text: string) => void
  /** Called once when speech ends with recognised text. */
  onFinal: (text: string, options: { autoSubmit: boolean }) => void
  /** Called with a user-facing message when recognition fails. */
  onError?: (message: string) => void
}

export function useSpeechRecognition(handlers: SpeechHandlers) {
  const [Recognition] = useState(getSpeechRecognition)
  const [lang, setLangState] = useState<VoiceLang>(readLang)
  const [autoSubmit, setAutoSubmitState] = useState<boolean>(readAutoSubmit)
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState("")
  const [error, setError] = useState<string | null>(null)

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const handlersRef = useRef(handlers)
  const autoSubmitRef = useRef(autoSubmit)

  useEffect(() => {
    handlersRef.current = handlers
  })
  useEffect(() => {
    autoSubmitRef.current = autoSubmit
  }, [autoSubmit])

  // Stop listening when the component unmounts.
  useEffect(() => () => recognitionRef.current?.abort(), [])

  const setLang = useCallback((next: VoiceLang) => {
    setLangState(next)
    try {
      localStorage.setItem(LANG_KEY, next)
    } catch {
      /* ignore */
    }
  }, [])

  const setAutoSubmit = useCallback((next: boolean) => {
    setAutoSubmitState(next)
    try {
      localStorage.setItem(AUTO_KEY, String(next))
    } catch {
      /* ignore */
    }
  }, [])

  const start = useCallback(() => {
    if (!Recognition || recognitionRef.current) return

    const recognition = new Recognition()
    recognition.lang = lang
    recognition.continuous = false
    recognition.interimResults = true
    recognition.maxAlternatives = 1

    let finalText = ""

    recognition.onresult = (event) => {
      let pending = ""
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        if (result.isFinal) finalText += result[0].transcript
        else pending += result[0].transcript
      }
      const live = `${finalText}${pending}`.replace(/\s+/g, " ").trim()
      setInterim(live)
      handlersRef.current.onInterim?.(live)
    }

    recognition.onerror = (event) => {
      const message = voiceErrorMessage(event.error)
      if (message) {
        setError(message)
        handlersRef.current.onError?.(message)
      }
    }

    recognition.onend = () => {
      recognitionRef.current = null
      setListening(false)
      setInterim("")
      const text = finalText.replace(/\s+/g, " ").trim()
      if (text) handlersRef.current.onFinal(text, { autoSubmit: autoSubmitRef.current })
    }

    setError(null)
    setInterim("")
    try {
      recognition.start()
      recognitionRef.current = recognition
      setListening(true)
    } catch {
      const message = "Couldn't start voice input. Please try again."
      setError(message)
      handlersRef.current.onError?.(message)
    }
  }, [Recognition, lang])

  /** Stop and keep what was heard (onFinal fires). */
  const stop = useCallback(() => {
    recognitionRef.current?.stop()
  }, [])

  const toggle = useCallback(() => {
    if (recognitionRef.current) recognitionRef.current.stop()
    else start()
  }, [start])

  return {
    supported: Recognition !== null,
    listening,
    interim,
    error,
    lang,
    setLang,
    autoSubmit,
    setAutoSubmit,
    start,
    stop,
    toggle,
  }
}

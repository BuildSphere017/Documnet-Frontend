import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, renderHook } from "@testing-library/react"
import {
  getSpeechRecognition,
  useSpeechRecognition,
  voiceErrorMessage,
  type SpeechRecognitionLike,
  type SpeechResultEventLike,
} from "@/hooks/useSpeechRecognition"

/** Fake SpeechRecognition that tests drive by hand. */
class FakeRecognition implements SpeechRecognitionLike {
  static instances: FakeRecognition[] = []
  lang = ""
  continuous = true
  interimResults = false
  maxAlternatives = 0
  onresult: ((event: SpeechResultEventLike) => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  started = false
  start = vi.fn(() => {
    this.started = true
  })
  stop = vi.fn(() => this.onend?.())
  abort = vi.fn(() => this.onend?.())

  constructor() {
    FakeRecognition.instances.push(this)
  }

  emit(parts: { text: string; final: boolean }[]) {
    this.onresult?.({
      resultIndex: 0,
      results: parts.map((p) => ({ isFinal: p.final, 0: { transcript: p.text } })),
    })
  }
}

const w = window as unknown as Record<string, unknown>

beforeEach(() => {
  FakeRecognition.instances = []
  localStorage.clear()
  w.webkitSpeechRecognition = FakeRecognition
})

afterEach(() => {
  delete w.webkitSpeechRecognition
  delete w.SpeechRecognition
})

describe("useSpeechRecognition", () => {
  it("reports unsupported browsers (e.g. Firefox)", () => {
    delete w.webkitSpeechRecognition
    expect(getSpeechRecognition()).toBeNull()
    const { result } = renderHook(() => useSpeechRecognition({ onFinal: vi.fn() }))
    expect(result.current.supported).toBe(false)
  })

  it("streams interim text and delivers the final transcript", () => {
    const onInterim = vi.fn()
    const onFinal = vi.fn()
    const { result } = renderHook(() => useSpeechRecognition({ onInterim, onFinal }))

    act(() => result.current.start())
    const rec = FakeRecognition.instances[0]
    expect(rec.start).toHaveBeenCalled()
    expect(rec.lang).toBe("en-IN")
    expect(rec.interimResults).toBe(true)
    expect(result.current.listening).toBe(true)

    act(() => rec.emit([{ text: "bitupoxy ka", final: false }]))
    expect(onInterim).toHaveBeenLastCalledWith("bitupoxy ka")
    expect(result.current.interim).toBe("bitupoxy ka")

    act(() => rec.emit([{ text: "bitupoxy ka drying time ", final: true }]))
    act(() => rec.stop())

    expect(onFinal).toHaveBeenCalledWith("bitupoxy ka drying time", { autoSubmit: true })
    expect(result.current.listening).toBe(false)
    expect(result.current.interim).toBe("")
  })

  it("remembers the language and auto-send choice", () => {
    const { result, unmount } = renderHook(() => useSpeechRecognition({ onFinal: vi.fn() }))
    act(() => {
      result.current.setLang("hi-IN")
      result.current.setAutoSubmit(false)
    })
    unmount()

    const onFinal = vi.fn()
    const again = renderHook(() => useSpeechRecognition({ onFinal }))
    expect(again.result.current.lang).toBe("hi-IN")
    expect(again.result.current.autoSubmit).toBe(false)

    act(() => again.result.current.start())
    const rec = FakeRecognition.instances.at(-1)!
    expect(rec.lang).toBe("hi-IN")
    act(() => rec.emit([{ text: "बिटुमेन की कीमत", final: true }]))
    act(() => rec.stop())
    expect(onFinal).toHaveBeenCalledWith("बिटुमेन की कीमत", { autoSubmit: false })
  })

  it("shows a clear message when the microphone is blocked", () => {
    const onError = vi.fn()
    const onFinal = vi.fn()
    const { result } = renderHook(() => useSpeechRecognition({ onFinal, onError }))

    act(() => result.current.start())
    const rec = FakeRecognition.instances[0]
    act(() => {
      rec.onerror?.({ error: "not-allowed" })
      rec.onend?.()
    })

    expect(onError).toHaveBeenCalledWith(expect.stringMatching(/microphone access is blocked/i))
    expect(result.current.error).toMatch(/blocked/i)
    expect(onFinal).not.toHaveBeenCalled()
    expect(result.current.listening).toBe(false)
  })

  it("toggle stops an active session", () => {
    const { result } = renderHook(() => useSpeechRecognition({ onFinal: vi.fn() }))
    act(() => result.current.toggle())
    expect(result.current.listening).toBe(true)
    act(() => result.current.toggle())
    expect(FakeRecognition.instances[0].stop).toHaveBeenCalled()
    expect(result.current.listening).toBe(false)
  })

  it("maps error codes to messages and ignores aborts", () => {
    expect(voiceErrorMessage("aborted")).toBeNull()
    expect(voiceErrorMessage("no-speech")).toMatch(/didn't catch/i)
    expect(voiceErrorMessage("audio-capture")).toMatch(/no microphone/i)
    expect(voiceErrorMessage("network")).toMatch(/internet/i)
  })
})

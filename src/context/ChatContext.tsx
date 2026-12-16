import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"

import { toast } from "sonner"

import { useAuth } from "@/context/AuthContext"
import {
  aiService,
  AiStreamError,
  STREAM_INTERRUPTED_MESSAGE,
  type AiFeedbackRating,
  type AiHistoryTurn,
} from "@/services/ai.service"
import { isCancelledRequest } from "@/lib/errors"
import {
  ChatSessionContext,
  type ChatScope,
  type ChatSession,
  type ChatTurn,
} from "@/hooks/useChatSession"

const STORAGE_PREFIX = "makphalt.chat.v1."

interface StoredChat {
  turns: ChatTurn[]
  scope: ChatScope | null
}

function storageKey(userId: string) {
  return `${STORAGE_PREFIX}${userId}`
}

function load(userId: string | undefined): StoredChat {
  if (!userId) return { turns: [], scope: null }
  try {
    const raw = sessionStorage.getItem(storageKey(userId))
    if (!raw) return { turns: [], scope: null }
    const parsed = JSON.parse(raw) as Partial<StoredChat>
    return {
      // An answer that was mid-stream when the page reloaded can't resume.
      turns: Array.isArray(parsed.turns)
        ? parsed.turns.map((t) => (t.streaming ? { ...t, streaming: false, stopped: true } : t))
        : [],
      scope: parsed.scope ?? null,
    }
  } catch {
    return { turns: [], scope: null }
  }
}

/** Removes every stored conversation (used when the user signs out). */
function clearAllStoredChats() {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i)
      if (key?.startsWith(STORAGE_PREFIX)) sessionStorage.removeItem(key)
    }
  } catch {
    /* storage unavailable: nothing to clear */
  }
}

let turnCounter = 0
/**
 * The last few finished messages (oldest first) sent with a new question,
 * so the server can understand follow-ups. Failed / unfinished turns are
 * skipped and long answers are trimmed.
 */
function historyFrom(turns: ChatTurn[], maxMessages = 6, maxChars = 1500): AiHistoryTurn[] {
  return turns
    .filter((t) => !t.error && !t.errorNote && !t.streaming && t.content.trim())
    .slice(-maxMessages)
    .map((t) => ({ role: t.role, content: t.content.slice(0, maxChars) }))
}

function newId() {
  turnCounter += 1
  return `${Date.now().toString(36)}-${turnCounter}`
}

const ERROR_TEXT = "Sorry — I couldn't get an answer just now."

export function ChatProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id

  const [state, setState] = useState<StoredChat & { owner: string | undefined }>(() => ({
    ...load(userId),
    owner: userId,
  }))
  const [pending, setPending] = useState(false)

  const controllerRef = useRef<AbortController | null>(null)

  // A different user (or sign-out) must never see the previous conversation:
  // swap the state during render so the old chat is never painted.
  if (state.owner !== userId) {
    setState({ ...load(userId), owner: userId })
    setPending(false)
  }

  // ...and stop any answer still on its way for the previous user. Stored
  // chats are wiped only on a real sign-out (a user → no user), not while
  // auth is still loading after a page refresh.
  const previousUserRef = useRef(userId)
  useEffect(() => {
    const previous = previousUserRef.current
    previousUserRef.current = userId
    if (previous === userId) return
    controllerRef.current?.abort()
    controllerRef.current = null
    if (previous && !userId) clearAllStoredChats()
  }, [userId])

  // Persist for this browser tab.
  useEffect(() => {
    if (!state.owner) return
    try {
      sessionStorage.setItem(
        storageKey(state.owner),
        JSON.stringify({ turns: state.turns, scope: state.scope }),
      )
    } catch {
      /* storage full or unavailable: keep the chat in memory only */
    }
  }, [state])

  // Abort whatever is running if the app unmounts.
  useEffect(() => () => controllerRef.current?.abort(), [])

  const appendTurn = useCallback((turn: ChatTurn) => {
    setState((s) => ({ ...s, turns: [...s.turns, turn] }))
  }, [])

  const updateTurn = useCallback((turnId: string, update: (turn: ChatTurn) => ChatTurn) => {
    setState((s) => ({
      ...s,
      turns: s.turns.map((t) => (t.id === turnId ? update(t) : t)),
    }))
  }, [])

  // Id of the answer currently streaming, so Stop can mark it.
  const streamingTurnRef = useRef<string | null>(null)

  const request = useCallback(
    (question: string, documentId: string | undefined, history: AiHistoryTurn[]) => {
      controllerRef.current?.abort()
      const controller = new AbortController()
      controllerRef.current = controller
      setPending(true)

      const turnId = newId()
      streamingTurnRef.current = turnId
      let started = false

      // Batch incoming text so we re-render at most ~20 times a second.
      let buffered = ""
      let flushTimer: number | null = null
      const flush = () => {
        flushTimer = null
        if (!buffered || controllerRef.current !== controller) return
        const text = buffered
        buffered = ""
        updateTurn(turnId, (t) => ({ ...t, content: t.content + text }))
      }

      const ensureTurn = () => {
        if (started) return
        started = true
        appendTurn({ id: turnId, role: "assistant", content: "", streaming: true, question, documentId })
      }

      aiService
        .chatStream(
          question,
          documentId,
          {
            onSources: ({ citations, results }) => {
              if (controllerRef.current !== controller) return
              ensureTurn()
              updateTurn(turnId, (t) => ({ ...t, citations: citations ?? [], results: results ?? [] }))
            },
            onDelta: (text) => {
              if (controllerRef.current !== controller) return
              ensureTurn()
              buffered += text
              if (flushTimer === null) flushTimer = window.setTimeout(flush, 50)
            },
            onFollowups: (items) => {
              if (controllerRef.current !== controller) return
              ensureTurn()
              updateTurn(turnId, (t) => ({ ...t, followups: items }))
            },
          },
          controller.signal,
          history,
        )
        .then((answer) => {
          if (controllerRef.current !== controller) return
          if (flushTimer !== null) window.clearTimeout(flushTimer)
          buffered = ""
          ensureTurn()
          // The server's final text is authoritative (marker removed, trimmed).
          updateTurn(turnId, (t) => ({ ...t, content: answer || t.content, streaming: false }))
        })
        .catch((error: unknown) => {
          if (flushTimer !== null) window.clearTimeout(flushTimer)
          if (isCancelledRequest(error) || controllerRef.current !== controller) return
          // Part of the answer arrived before it failed: keep that text,
          // mark it unfinished and show why (with "Try again").
          if (error instanceof AiStreamError && error.partialAnswer.trim()) {
            const partial = error.partialAnswer
            ensureTurn()
            updateTurn(turnId, (t) => ({
              ...t,
              content: partial,
              streaming: false,
              stopped: true,
              errorNote: error.message,
            }))
            return
          }
          const message =
            error instanceof AiStreamError &&
            (error.status === 429 || error.message === STREAM_INTERRUPTED_MESSAGE)
              ? error.message
              : ERROR_TEXT
          const failed: ChatTurn = {
            id: turnId,
            role: "assistant",
            content: message,
            error: true,
            question,
            documentId,
          }
          if (started) updateTurn(turnId, () => failed)
          else appendTurn(failed)
        })
        .finally(() => {
          if (controllerRef.current === controller) {
            controllerRef.current = null
            streamingTurnRef.current = null
            setPending(false)
          }
        })
    },
    [appendTurn, updateTurn],
  )

  const send = useCallback(
    (raw: string) => {
      const question = raw.trim()
      if (!question || controllerRef.current) return
      // History = the conversation before this question.
      const history = historyFrom(state.turns)
      appendTurn({ id: newId(), role: "user", content: question })
      request(question, state.scope?.documentId, history)
    },
    [appendTurn, request, state.scope, state.turns],
  )

  const retry = useCallback(
    (turnId: string) => {
      if (controllerRef.current) return
      const failed = state.turns.find((t) => t.id === turnId && (t.error || t.errorNote))
      if (!failed?.question) return
      // History = turns before the failed answer, minus its own question.
      const before = state.turns.slice(0, state.turns.findIndex((t) => t.id === turnId))
      const last = before[before.length - 1]
      const history = historyFrom(
        last?.role === "user" && last.content === failed.question ? before.slice(0, -1) : before,
      )
      setState((s) => ({ ...s, turns: s.turns.filter((t) => t.id !== turnId) }))
      request(failed.question, failed.documentId, history)
    },
    [request, state.turns],
  )

  const stop = useCallback(() => {
    controllerRef.current?.abort()
    controllerRef.current = null
    const streamingId = streamingTurnRef.current
    streamingTurnRef.current = null
    if (streamingId) {
      // Keep whatever arrived, marked as stopped.
      updateTurn(streamingId, (t) => ({ ...t, streaming: false, stopped: true }))
    }
    setPending(false)
  }, [updateTurn])

  const clear = useCallback(() => {
    stop()
    setState((s) => ({ ...s, turns: [], scope: null }))
  }, [stop])

  const setScope = useCallback((scope: ChatScope | null) => {
    setState((s) => ({ ...s, scope }))
  }, [])

  const rate = useCallback(
    (turnId: string, rating: AiFeedbackRating, comment?: string) => {
      const turn = state.turns.find((t) => t.id === turnId && t.role === "assistant")
      if (!turn) return
      updateTurn(turnId, (t) => ({ ...t, feedback: rating }))

      aiService
        .feedback({
          rating,
          comment: comment?.trim() || undefined,
          question: turn.question || "(unknown question)",
          answer: turn.content,
          sources: (turn.citations ?? []).map((c) => ({
            documentId: c.documentId,
            title: c.title,
            page: c.page,
          })),
        })
        .catch(() => {
          // Feedback is best-effort; undo the mark so the user can try again.
          updateTurn(turnId, (t) => ({ ...t, feedback: undefined }))
          toast.error("Couldn't send feedback. Please try again.")
        })
    },
    [state.turns, updateTurn],
  )

  const value = useMemo<ChatSession>(
    () => ({
      turns: state.turns,
      scope: state.scope,
      pending,
      send,
      retry,
      stop,
      clear,
      setScope,
      rate,
    }),
    [state.turns, state.scope, pending, send, retry, stop, clear, setScope, rate],
  )

  return <ChatSessionContext.Provider value={value}>{children}</ChatSessionContext.Provider>
}

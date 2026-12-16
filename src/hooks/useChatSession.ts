import { createContext, useContext } from "react"
import type { AiCitation, AiFeedbackRating, AiSearchResult } from "@/services/ai.service"

export interface ChatTurn {
  id: string
  role: "user" | "assistant"
  content: string
  citations?: AiCitation[]
  results?: AiSearchResult[]
  /** Suggested next questions shown under an answer. */
  followups?: string[]
  /** True while the answer text is still arriving. */
  streaming?: boolean
  /** The answer was stopped before it finished. */
  stopped?: boolean
  /**
   * The answer broke off with an error after part of it arrived: the
   * partial text is kept and this message is shown under it (with retry).
   */
  errorNote?: string
  /** 👍 / 👎 the user gave this answer. */
  feedback?: AiFeedbackRating
  /** Assistant turn that failed; `question` is what to resend on retry. */
  error?: boolean
  /** The question this answer responds to (for retry and feedback). */
  question?: string
  documentId?: string
}

/** Optional: restrict the conversation to one document. */
export interface ChatScope {
  documentId: string
  title: string
}

export interface ChatSession {
  turns: ChatTurn[]
  /** A question is being answered (searching or streaming). */
  pending: boolean
  scope: ChatScope | null
  send: (question: string) => void
  retry: (turnId: string) => void
  stop: () => void
  clear: () => void
  setScope: (scope: ChatScope | null) => void
  /** Record 👍 / 👎 (with an optional comment) for an answer. */
  rate: (turnId: string, rating: AiFeedbackRating, comment?: string) => void
}

export const ChatSessionContext = createContext<ChatSession | null>(null)

/**
 * One conversation shared by the floating AI Assistant and the
 * AI Search page, so a question asked in one place shows up in both.
 */
export function useChatSession(): ChatSession {
  const ctx = useContext(ChatSessionContext)
  if (!ctx) {
    throw new Error("useChatSession must be used within ChatProvider")
  }
  return ctx
}

/** Heuristic: does this text read like a question (vs. a document lookup)? */
export function looksLikeQuestion(text: string): boolean {
  const q = text.trim().toLowerCase()
  if (!q) return false
  if (q.endsWith("?")) return true
  if (
    /^(what|whats|what's|how|why|when|where|which|who|whom|whose|is|are|can|could|does|do|did|should|will|would|explain|summari[sz]e|compare|tell|give|show|list|kitna|kitni|kitne|kya|kaise|kab|kahan|kaun|kyu|kyun|batao|bataiye)\b/.test(
      q,
    )
  ) {
    return true
  }
  return q.split(/\s+/).length > 5
}

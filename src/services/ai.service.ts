import { api } from "@/lib/api"
import { loginUrlWithNext } from "@/lib/redirect"

export interface AiSearchResult {
  documentId: string
  title: string
  fileName: string
  fileType: string
  matchedParagraph: string
  /** Strength relative to the best result (1 = best). */
  confidence: number
  matchType?: string
  relevance?: "best" | "strong" | "related"
  /** Why it matched: name, details, text, meaning. */
  reasons?: string[]
}

export interface AiSearchResponse {
  query: string
  results: AiSearchResult[]
}

export interface AiCitation {
  ref: number
  documentId: string
  title: string
  page: number | null
  snippet: string
}

export interface AiChatResponse {
  answer: string
  citations: AiCitation[]
  results: AiSearchResult[]
  followups?: string[]
}

export type AiFeedbackRating = "up" | "down"

export interface AiFeedbackInput {
  rating: AiFeedbackRating
  question: string
  answer: string
  comment?: string
  sources?: { documentId: string; title: string; page?: number | null }[]
}

/** Callbacks for a streamed answer, in the order the server sends them. */
export interface ChatStreamHandlers {
  onSources?: (data: { citations: AiCitation[]; results: AiSearchResult[] }) => void
  onDelta?: (text: string) => void
  onFollowups?: (items: string[]) => void
}

/** Error from the streaming endpoint, with the HTTP-like status when known. */
export class AiStreamError extends Error {
  status?: number
  /** Answer text received before the failure (may be empty). */
  partialAnswer: string

  constructor(message: string, status?: number, partialAnswer = "") {
    super(message)
    this.name = "AiStreamError"
    this.status = status
    this.partialAnswer = partialAnswer
  }
}

export const STREAM_INTERRUPTED_MESSAGE =
  "The answer was interrupted. Please try again."

function apiUrl(path: string) {
  const base = String(api.defaults.baseURL ?? "").replace(/\/$/, "")
  return `${base}${path}`
}

/** Parse "event: x\ndata: {...}" blocks from a text/event-stream body. */
async function readEvents(
  body: ReadableStream<Uint8Array>,
  onEvent: (event: string, data: unknown) => void,
) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ""

  const flush = (block: string) => {
    let event = "message"
    const dataLines: string[] = []
    for (const line of block.split("\n")) {
      if (line.startsWith("event:")) event = line.slice(6).trim()
      else if (line.startsWith("data:")) dataLines.push(line.slice(5).replace(/^ /, ""))
    }
    if (!dataLines.length) return
    try {
      onEvent(event, JSON.parse(dataLines.join("\n")))
    } catch {
      /* ignore malformed event */
    }
  }

  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n")

    let boundary: number
    while ((boundary = buffer.indexOf("\n\n")) !== -1) {
      flush(buffer.slice(0, boundary))
      buffer = buffer.slice(boundary + 2)
    }
  }

  if (buffer.trim()) flush(buffer)
}

/**
 * Earlier messages sent with a question so follow-ups like
 * "and its shelf life?" can be understood (oldest first).
 */
export interface AiHistoryTurn {
  role: "user" | "assistant"
  content: string
}

export const aiService = {
  async search(
    query: string,
    signal?: AbortSignal
  ): Promise<AiSearchResponse> {
    const { data } =
      await api.post<AiSearchResponse>(
        "/ai/search",
        { query },
        { signal }
      )

    return data
  },

  async chat(
    question: string,
    documentId?: string,
    signal?: AbortSignal,
    history?: AiHistoryTurn[]
  ): Promise<AiChatResponse> {
    const { data } =
      await api.post<AiChatResponse>(
        "/ai/chat",
        {
          question,
          documentId,
          history: history?.length ? history : undefined,
        },
        { signal }
      )

    return data
  },

  /**
   * Ask a question and receive the answer as it is written (Server-Sent
   * Events). Resolves with the final answer text. Abort with `signal`.
   */
  async chatStream(
    question: string,
    documentId: string | undefined,
    handlers: ChatStreamHandlers,
    signal?: AbortSignal,
    history?: AiHistoryTurn[],
  ): Promise<string> {
    const response = await fetch(apiUrl("/ai/chat/stream"), {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
        // Required by the backend's CSRF check for cookie sessions.
        "X-Requested-With": "makphalt",
      },
      body: JSON.stringify({
        question,
        documentId,
        history: history?.length ? history : undefined,
      }),
      signal,
    })

    const type = response.headers.get("content-type") ?? ""

    if (!response.ok || !type.includes("text/event-stream") || !response.body) {
      if (response.status === 401 && !window.location.pathname.startsWith("/login")) {
        window.location.replace(
          loginUrlWithNext(window.location.pathname + window.location.search),
        )
      }
      let message = "Sorry — I couldn't get an answer just now."
      try {
        const data = await response.json()
        if (typeof data?.message === "string") message = data.message
      } catch {
        /* not JSON */
      }
      throw new AiStreamError(message, response.status)
    }

    let answer = ""
    let failure: AiStreamError | null = null
    let finished = false

    try {
      await readEvents(response.body, (event, data) => {
        const payload = data as Record<string, unknown>
        switch (event) {
          case "sources":
            handlers.onSources?.(payload as { citations: AiCitation[]; results: AiSearchResult[] })
            break
          case "delta": {
            const text = String(payload.text ?? "")
            answer += text
            handlers.onDelta?.(text)
            break
          }
          case "followups":
            handlers.onFollowups?.(Array.isArray(payload.items) ? (payload.items as string[]) : [])
            break
          case "done":
            finished = true
            if (typeof payload.answer === "string" && payload.answer) answer = payload.answer
            break
          case "error":
            // May arrive after part of the answer: keep that text.
            failure = new AiStreamError(
              String(payload.message ?? "The AI service is temporarily unavailable."),
              typeof payload.status === "number" ? payload.status : undefined,
              answer,
            )
            break
        }
      })
    } catch (error) {
      // Stopped by the user: let the caller see the abort as it is.
      if (signal?.aborted) throw error
      // The connection dropped mid-answer.
      throw new AiStreamError(STREAM_INTERRUPTED_MESSAGE, undefined, answer)
    }

    if (failure) throw failure
    // The stream ended without "done" (e.g. the server restarted or a proxy
    // cut it off): never present a cut-off answer as complete.
    if (!finished) {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError")
      throw new AiStreamError(STREAM_INTERRUPTED_MESSAGE, undefined, answer)
    }
    return answer
  },

  async feedback(input: AiFeedbackInput): Promise<void> {
    await api.post("/ai/feedback", input)
  },
}

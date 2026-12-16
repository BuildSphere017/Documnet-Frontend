import { afterEach, describe, expect, it, vi } from "vitest"
import { aiService, AiStreamError, STREAM_INTERRUPTED_MESSAGE } from "@/services/ai.service"

function sse(events: [string, unknown][]) {
  const text = events.map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join("")
  const bytes = new TextEncoder().encode(text)
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes)
      controller.close()
    },
  })
  return {
    ok: true,
    status: 200,
    headers: new Headers({ "content-type": "text/event-stream" }),
    body,
  } as unknown as Response
}

function mockStream(events: [string, unknown][]) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(sse(events)))
}

async function streamError(promise: Promise<unknown>): Promise<AiStreamError> {
  try {
    await promise
  } catch (e) {
    expect(e).toBeInstanceOf(AiStreamError)
    return e as AiStreamError
  }
  throw new Error("expected the stream to fail")
}

describe("aiService.chatStream", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("resolves with the final answer when `done` arrives", async () => {
    mockStream([
      ["delta", { text: "Hel" }],
      ["delta", { text: "lo" }],
      ["done", { answer: "Hello." }],
    ])
    const onDelta = vi.fn()
    await expect(aiService.chatStream("q", undefined, { onDelta })).resolves.toBe("Hello.")
    expect(onDelta).toHaveBeenCalledTimes(2)
  })

  it("treats a stream that ends without `done` as interrupted, keeping the text", async () => {
    mockStream([["delta", { text: "Half an ans" }]])
    const err = await streamError(aiService.chatStream("q", undefined, {}))
    expect(err.message).toBe(STREAM_INTERRUPTED_MESSAGE)
    expect(err.partialAnswer).toBe("Half an ans")
  })

  it("keeps partial text when an error event arrives mid-answer", async () => {
    mockStream([
      ["delta", { text: "Partial" }],
      ["error", { status: 503, message: "The AI service is temporarily unavailable." }],
    ])
    const err = await streamError(aiService.chatStream("q", undefined, {}))
    expect(err.message).toBe("The AI service is temporarily unavailable.")
    expect(err.status).toBe(503)
    expect(err.partialAnswer).toBe("Partial")
  })
})

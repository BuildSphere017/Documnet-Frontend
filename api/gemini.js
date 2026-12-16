// Gemini relay (Vercel Function, pinned to Mumbai via vercel.json "regions").
//
// The backend runs in a region Gemini rejects ("User location is not
// supported"). It sends Gemini requests here instead; this function forwards
// them to Google from a supported region and streams the response back.
//
// Locked down: requires the shared GEMINI_RELAY_SECRET header and only
// forwards Gemini model calls (no open proxy).

import { timingSafeEqual } from "node:crypto"

const GEMINI_BASE = "https://generativelanguage.googleapis.com/"
const ALLOWED_PATH =
  /^v1beta\/models\/[A-Za-z0-9._-]+:(generateContent|streamGenerateContent|embedContent|batchEmbedContents)(\?alt=sse)?$/

/** Largest request body forwarded (Vercel functions cap bodies at ~4.5 MB). */
const MAX_BODY_BYTES = 4 * 1024 * 1024

function secretMatches(given) {
  const expected = process.env.GEMINI_RELAY_SECRET || ""
  if (!expected || !given) return false
  const a = Buffer.from(String(given))
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

function json(status, message) {
  return new Response(JSON.stringify({ error: { message } }), {
    status,
    headers: { "content-type": "application/json" },
  })
}

export async function POST(request) {
  if (!secretMatches(request.headers.get("x-relay-secret"))) {
    return json(401, "Relay: unauthorized")
  }

  const path = new URL(request.url).searchParams.get("path") || ""
  if (!ALLOWED_PATH.test(path)) {
    return json(400, "Relay: path not allowed")
  }

  const apiKey = request.headers.get("x-goog-api-key")
  if (!apiKey) return json(400, "Relay: missing API key")

  const declared = Number(request.headers.get("content-length") || 0)
  if (declared > MAX_BODY_BYTES) return json(413, "Relay: request too large")

  // content-length can be missing or wrong, so check what was really sent.
  const body = await request.text()
  if (Buffer.byteLength(body) > MAX_BODY_BYTES) {
    return json(413, "Relay: request too large")
  }

  let upstream
  try {
    upstream = await fetch(GEMINI_BASE + path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body,
      signal: request.signal,
    })
  } catch (error) {
    // The caller went away: nobody is waiting for an answer.
    if (request.signal?.aborted) throw error
    return json(502, "Relay: couldn't reach Gemini")
  }

  // Pass status, type and body straight through (body streams for SSE).
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "content-type": upstream.headers.get("content-type") || "application/json",
      "cache-control": "no-cache, no-transform",
    },
  })
}

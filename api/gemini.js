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

  const upstream = await fetch(GEMINI_BASE + path, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: await request.text(),
    signal: request.signal,
  })

  // Pass status, type and body straight through (body streams for SSE).
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "content-type": upstream.headers.get("content-type") || "application/json",
      "cache-control": "no-cache, no-transform",
    },
  })
}

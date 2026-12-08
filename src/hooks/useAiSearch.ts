import { useEffect, useRef } from "react"
import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"
import { aiService } from "@/services/ai.service"
import { getApiErrorMessage, isCancelledRequest } from "@/lib/errors"

/**
 * Keeps one in-flight request per hook: starting a new one aborts the
 * previous request, and unmounting aborts whatever is still running, so
 * the backend stops paying for answers nobody will read.
 */
function useAbortableRequest() {
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => controllerRef.current?.abort()
  }, [])

  return {
    next(): AbortSignal {
      controllerRef.current?.abort()
      controllerRef.current = new AbortController()
      return controllerRef.current.signal
    },
    abort() {
      controllerRef.current?.abort()
    },
  }
}

export function useAiSearch() {
  const request = useAbortableRequest()

  const mutation = useMutation({
    mutationFn: (query: string) => aiService.search(query, request.next()),
    onError: (e: unknown) => {
      if (isCancelledRequest(e)) return
      toast.error(getApiErrorMessage(e, "AI search failed"))
    },
  })

  return { ...mutation, abort: request.abort }
}

// Chat requests live in ChatProvider (src/context/ChatContext.tsx) so the
// floating assistant and the AI Search page share one conversation.

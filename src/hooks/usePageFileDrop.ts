import { useEffect, useRef, useState } from "react"

import { isFileDrag } from "@/components/documents/uploadFiles"

/**
 * "Drop files anywhere on the page": listens on the window while
 * `enabled`, and returns whether files are being dragged over the page
 * (to show an overlay). Dropped files go to `onDrop`.
 *
 * While `suspended` (e.g. the upload sheet is open, with its own drop
 * zones) drags are ignored, but a stray drop is still prevented from
 * opening the file in the browser.
 */
export function usePageFileDrop({
  enabled,
  suspended,
  onDrop,
}: {
  enabled: boolean
  suspended: boolean
  onDrop: (files: File[]) => void
}): boolean {
  const [dragging, setDragging] = useState(false)
  const dragDepth = useRef(0)

  // Read by the window listeners, so they don't re-subscribe on every
  // change.
  const suspendedRef = useRef(suspended)
  const onDropRef = useRef(onDrop)
  useEffect(() => {
    suspendedRef.current = suspended
    onDropRef.current = onDrop
  }, [suspended, onDrop])

  useEffect(() => {
    if (!enabled) return

    const handleDragEnter = (e: DragEvent) => {
      if (!isFileDrag(e)) return
      e.preventDefault()
      if (suspendedRef.current) return
      dragDepth.current++
      setDragging(true)
    }
    const handleDragOver = (e: DragEvent) => {
      if (isFileDrag(e)) e.preventDefault()
    }
    const handleDragLeave = (e: DragEvent) => {
      if (!isFileDrag(e)) return
      dragDepth.current = Math.max(0, dragDepth.current - 1)
      if (dragDepth.current === 0) setDragging(false)
    }
    const handleDrop = (e: DragEvent) => {
      if (!isFileDrag(e)) return
      // Always prevent the browser from opening the file.
      e.preventDefault()
      dragDepth.current = 0
      setDragging(false)
      if (suspendedRef.current) return
      const files = Array.from(e.dataTransfer?.files ?? [])
      if (files.length) onDropRef.current(files)
    }

    window.addEventListener("dragenter", handleDragEnter)
    window.addEventListener("dragover", handleDragOver)
    window.addEventListener("dragleave", handleDragLeave)
    window.addEventListener("drop", handleDrop)
    return () => {
      window.removeEventListener("dragenter", handleDragEnter)
      window.removeEventListener("dragover", handleDragOver)
      window.removeEventListener("dragleave", handleDragLeave)
      window.removeEventListener("drop", handleDrop)
    }
  }, [enabled])

  return dragging
}

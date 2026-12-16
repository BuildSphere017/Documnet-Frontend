import { useCallback, useEffect, useMemo, useState } from "react"

import type { DocumentItem } from "@/types"

/**
 * Multi-select for a paged document list.
 *
 * Keyed by document id, NOT by page or row: the selection survives
 * paging, searching and filtering so it can be built up across pages.
 * The document objects are kept so Move / Delete still work for
 * selected documents that are no longer on screen.
 */
export function useDocumentSelection(docs: DocumentItem[]) {
  const [selection, setSelection] = useState<Map<string, DocumentItem>>(
    () => new Map(),
  )
  const selected = useMemo(() => new Set(selection.keys()), [selection])
  const selectedDocs = useMemo(() => [...selection.values()], [selection])

  // Keep selected documents current: when a selected one is (re)loaded
  // with changes, e.g. after Move, replace the stored copy.
  useEffect(() => {
    setSelection((prev) => {
      let next: Map<string, DocumentItem> | null = null
      for (const d of docs) {
        if (prev.has(d.id) && prev.get(d.id) !== d) {
          next ??= new Map(prev)
          next.set(d.id, d)
        }
      }
      return next ?? prev
    })
  }, [docs])

  /** Selected documents that aren't on the current page. */
  const offPageCount = useMemo(() => {
    const onPage = new Set(docs.map((d) => d.id))
    return selectedDocs.filter((d) => !onPage.has(d.id)).length
  }, [docs, selectedDocs])

  const toggleSelect = (id: string) =>
    setSelection((prev) => {
      const next = new Map(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        const doc = docs.find((d) => d.id === id)
        if (doc) next.set(id, doc)
      }
      return next
    })

  // Header checkbox: (de)selects this page only, leaving other pages alone.
  const toggleSelectAll = () =>
    setSelection((prev) => {
      const next = new Map(prev)
      const allOnPage = docs.length > 0 && docs.every((d) => prev.has(d.id))
      for (const d of docs) {
        if (allOnPage) next.delete(d.id)
        else next.set(d.id, d)
      }
      return next
    })

  const clearSelection = useCallback(() => setSelection(new Map()), [])

  const unselect = useCallback(
    (ids: string[]) =>
      setSelection((prev) => {
        if (!ids.some((id) => prev.has(id))) return prev
        const next = new Map(prev)
        ids.forEach((id) => next.delete(id))
        return next
      }),
    [],
  )

  return {
    selected,
    selectedDocs,
    offPageCount,
    toggleSelect,
    toggleSelectAll,
    clearSelection,
    unselect,
  }
}

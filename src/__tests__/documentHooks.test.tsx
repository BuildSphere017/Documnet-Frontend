import { describe, expect, it, vi } from "vitest"
import { act, renderHook } from "@testing-library/react"
import { usePageFileDrop } from "@/hooks/usePageFileDrop"
import { useDocumentSelection } from "@/hooks/useDocumentSelection"
import type { DocumentItem } from "@/types"

function fileDragEvent(type: string, files: File[] = []) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, "dataTransfer", {
    value: { types: ["Files"], files },
  })
  return event
}

describe("usePageFileDrop", () => {
  it("tracks dragging and hands dropped files over", () => {
    const onDrop = vi.fn()
    const { result } = renderHook(() =>
      usePageFileDrop({ enabled: true, suspended: false, onDrop }),
    )

    act(() => {
      window.dispatchEvent(fileDragEvent("dragenter"))
    })
    expect(result.current).toBe(true)

    const file = new File(["x"], "a.pdf")
    const drop = fileDragEvent("drop", [file])
    act(() => {
      window.dispatchEvent(drop)
    })
    expect(result.current).toBe(false)
    expect(drop.defaultPrevented).toBe(true)
    expect(onDrop).toHaveBeenCalledWith([file])
  })

  it("ignores drags and drops while suspended (upload sheet open)", () => {
    const onDrop = vi.fn()
    const { result } = renderHook(() =>
      usePageFileDrop({ enabled: true, suspended: true, onDrop }),
    )

    act(() => {
      window.dispatchEvent(fileDragEvent("dragenter"))
    })
    expect(result.current).toBe(false)

    const drop = fileDragEvent("drop", [new File(["x"], "a.pdf")])
    act(() => {
      window.dispatchEvent(drop)
    })
    // Still stops the browser from opening the file...
    expect(drop.defaultPrevented).toBe(true)
    // ...but doesn't reopen the sheet.
    expect(onDrop).not.toHaveBeenCalled()
  })
})

describe("useDocumentSelection", () => {
  const doc = (id: string) => ({ id, title: id }) as DocumentItem

  it("keeps selections across pages and unselects only given ids", () => {
    const page1 = [doc("a"), doc("b")]
    const page2 = [doc("c")]
    const { result, rerender } = renderHook(({ docs }) => useDocumentSelection(docs), {
      initialProps: { docs: page1 },
    })

    act(() => result.current.toggleSelectAll())
    rerender({ docs: page2 })
    act(() => result.current.toggleSelect("c"))

    expect([...result.current.selected].sort()).toEqual(["a", "b", "c"])
    expect(result.current.offPageCount).toBe(2)

    act(() => result.current.unselect(["a", "c"]))
    expect([...result.current.selected]).toEqual(["b"])
  })
})

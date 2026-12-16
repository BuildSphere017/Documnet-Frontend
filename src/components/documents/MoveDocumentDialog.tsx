import { useState, useEffect, type KeyboardEvent } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { FolderOpen, Check, ChevronRight, Loader2, Home } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { useMoveDocument, useFolders } from "@/hooks/useFolders"
import { cn } from "@/lib/utils"
import { BULK_CONCURRENCY, mapWithConcurrency } from "@/lib/pool"
import { folderService } from "@/services/folder.service"
import type { DocumentItem, Folder } from "@/types"

/**
 * Move one document, or several at once (bulk), to another folder
 * (or root) via a recursive folder tree.
 */
export function MoveDocumentDialog({
  doc,
  currentFolderId,
  onClose,
}: {
  doc: DocumentItem | DocumentItem[] | null
  currentFolderId: string | null
  /** `movedIds` lists the documents a bulk move actually moved. */
  onClose: (movedIds?: string[]) => void
}) {
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(
    currentFolderId,
  )

  const moveMutation = useMoveDocument()
  const qc = useQueryClient()
  const [bulkPending, setBulkPending] = useState(false)

  useEffect(() => {
    if (doc) {
      setSelectedFolderId(currentFolderId)
    }
  }, [doc, currentFolderId])

  const docs: DocumentItem[] = Array.isArray(doc) ? doc : doc ? [doc] : []
  const isBulk = docs.length > 1
  const open = docs.length > 0

  const pending = moveMutation.isPending || bulkPending

  const moveMany = async () => {
    setBulkPending(true)

    const results = await mapWithConcurrency(docs, BULK_CONCURRENCY, (d) =>
      folderService.moveDocument(d.id, selectedFolderId),
    )

    setBulkPending(false)

    const failed = results.filter((r) => r.status === "rejected").length
    const moved = results.length - failed
    const movedIds = docs
      .filter((_, i) => results[i].status === "fulfilled")
      .map((d) => d.id)

    qc.invalidateQueries({ queryKey: ["documents"] })
    qc.invalidateQueries({ queryKey: ["folders"] })

    if (failed === 0) {
      toast.success(`Moved ${moved} document${moved === 1 ? "" : "s"}`)
      onClose(movedIds)
    } else if (moved > 0) {
      // The ones that failed stay selected so they can be retried.
      toast.warning(`Moved ${moved}, but ${failed} couldn't be moved`)
      onClose(movedIds)
    } else {
      toast.error("Couldn't move the selected documents")
    }
  }

  const handleMove = () => {
    if (isBulk) {
      void moveMany()
      return
    }

    if (selectedFolderId === currentFolderId) {
      toast.error("Document is already in this folder")
      return
    }

    moveMutation.mutate(
      { documentId: docs[0].id, folderId: selectedFolderId },
      { onSuccess: () => onClose() },
    )
  }

  const rootSelected = selectedFolderId === null
  const rootIsCurrent = currentFolderId === null

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !pending) onClose()
      }}
    >
      <DialogContent
        className="
          flex max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-lg
          flex-col gap-0 overflow-hidden rounded-2xl p-0
          sm:max-h-[calc(100vh-3rem)]
        "
      >
        {open && (
          <>
            {/* Header */}
            <div className="flex shrink-0 items-center gap-3 border-b border-border px-4 py-4 pr-12 sm:px-5 sm:pr-12">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <FolderOpen className="h-4 w-4" />
              </div>

              <div className="min-w-0 flex-1">
                <DialogTitle className="truncate text-base font-semibold leading-tight text-foreground sm:text-lg">
                  {isBulk ? `Move ${docs.length} documents` : "Move document"}
                </DialogTitle>

                <DialogDescription
                  className="mt-1 truncate text-xs"
                  title={
                    isBulk ? docs.map((d) => d.title).join(", ") : docs[0].title
                  }
                >
                  {isBulk
                    ? docs.map((d) => d.title).join(", ")
                    : docs[0].title}
                </DialogDescription>
              </div>
            </div>

            {/* Destination tree */}
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
              <p
                id="move-destination-label"
                className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Choose destination
              </p>

              <div className="overflow-hidden rounded-xl border border-border bg-muted/30">
                <button
                  type="button"
                  onClick={() => setSelectedFolderId(null)}
                  disabled={rootIsCurrent && !isBulk}
                  aria-pressed={rootSelected}
                  className={cn(
                    "flex w-full items-center gap-3 border-b border-border px-3 py-3 text-left transition-colors",
                    "focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                    rootIsCurrent && !isBulk
                      ? "cursor-not-allowed opacity-60"
                      : "hover:bg-muted/60",
                    rootSelected && "bg-primary/10",
                  )}
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <Home className="h-4 w-4" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-foreground">Root</p>
                    <p className="text-xs text-muted-foreground">
                      Documents outside folders
                    </p>
                  </div>

                  {rootIsCurrent && !isBulk ? (
                    <span className="shrink-0 text-[10px] font-medium text-muted-foreground">
                      Current
                    </span>
                  ) : (
                    rootSelected && (
                      <Check className="h-4 w-4 shrink-0 text-primary" />
                    )
                  )}
                </button>

                <div
                  role="tree"
                  aria-labelledby="move-destination-label"
                  className="max-h-[45vh] overflow-y-auto p-2"
                >
                  <FolderTreeNode
                    parentId={null}
                    selectedFolderId={selectedFolderId}
                    currentFolderId={isBulk ? null : currentFolderId}
                    onSelect={setSelectedFolderId}
                  />
                </div>
              </div>

              <p className="mt-2 text-[11px] text-muted-foreground">
                Tip: use → / ← to expand or collapse a folder.
              </p>
            </div>

            {/* Footer */}
            <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-border bg-muted/30 px-4 py-4 sm:flex-row sm:justify-end sm:px-5">
              <Button
                type="button"
                variant="outline"
                onClick={() => onClose()}
                disabled={pending}
                className="h-10 w-full rounded-lg sm:w-auto"
              >
                Cancel
              </Button>

              <Button
                type="button"
                onClick={handleMove}
                disabled={
                  pending || (!isBulk && selectedFolderId === currentFolderId)
                }
                className="h-10 w-full rounded-lg sm:w-auto"
              >
                {pending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Moving...
                  </>
                ) : (
                  <>
                    <FolderOpen className="h-4 w-4" />
                    Move here
                  </>
                )}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

/* Recursive folder tree used by the move dialog. */

function FolderTreeNode({
  parentId,
  selectedFolderId,
  currentFolderId,
  onSelect,
}: {
  parentId: string | null
  selectedFolderId: string | null
  currentFolderId: string | null
  onSelect: (folderId: string) => void
}) {
  const { data: folders, isLoading, isError } = useFolders(parentId)

  if (isLoading) {
    return (
      <div className="space-y-2 p-2" aria-busy="true">
        <Skeleton className="h-9 w-full rounded-lg" />
        <Skeleton className="h-9 w-4/5 rounded-lg" />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="px-3 py-4 text-center text-xs text-destructive">
        Couldn't load folders.
      </div>
    )
  }

  if (!folders?.length) {
    if (parentId === null) {
      return (
        <div className="px-3 py-6 text-center text-xs text-muted-foreground">
          No folders created yet.
        </div>
      )
    }

    return null
  }

  return (
    <div role={parentId === null ? undefined : "group"} className="space-y-1">
      {folders.map((folder) => (
        <FolderTreeItem
          key={folder.id}
          folder={folder}
          selectedFolderId={selectedFolderId}
          currentFolderId={currentFolderId}
          onSelect={onSelect}
        />
      ))}
    </div>
  )
}

function FolderTreeItem({
  folder,
  selectedFolderId,
  currentFolderId,
  onSelect,
}: {
  folder: Folder
  selectedFolderId: string | null
  currentFolderId: string | null
  onSelect: (folderId: string) => void
}) {
  const [expanded, setExpanded] = useState(false)

  const hasChildren = (folder.childCount ?? 0) > 0
  const isSelected = selectedFolderId === folder.id
  const isCurrent = currentFolderId === folder.id

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowRight" && hasChildren && !expanded) {
      e.preventDefault()
      setExpanded(true)
    } else if (e.key === "ArrowLeft" && expanded) {
      e.preventDefault()
      setExpanded(false)
    }
  }

  return (
    <div
      role="treeitem"
      aria-selected={isSelected}
      aria-expanded={hasChildren ? expanded : undefined}
    >
      <div
        className={cn(
          "flex min-w-0 items-center gap-1 rounded-lg border transition-colors",
          isSelected
            ? "border-primary/30 bg-primary/10"
            : "border-transparent hover:bg-muted/60",
          isCurrent && "opacity-60",
        )}
      >
        <button
          type="button"
          tabIndex={-1}
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground",
            hasChildren ? "hover:bg-muted" : "cursor-default opacity-30",
          )}
          onClick={() => {
            if (hasChildren) {
              setExpanded((value) => !value)
            }
          }}
          disabled={!hasChildren}
          aria-label={
            expanded ? `Collapse ${folder.name}` : `Expand ${folder.name}`
          }
        >
          <ChevronRight
            className={cn(
              "h-4 w-4 transition-transform",
              expanded && "rotate-90",
            )}
          />
        </button>

        <button
          type="button"
          onClick={() => {
            if (!isCurrent) {
              onSelect(folder.id)
            }
          }}
          onKeyDown={onKeyDown}
          aria-disabled={isCurrent}
          title={folder.name}
          className={cn(
            "flex min-w-0 flex-1 items-center gap-2 rounded-md py-2 pr-3 text-left",
            "focus:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isCurrent && "cursor-not-allowed",
          )}
        >
          <FolderOpen
            className={cn(
              "h-4 w-4 shrink-0",
              isSelected ? "text-primary" : "text-muted-foreground",
            )}
          />

          <span className="min-w-0 flex-1 truncate text-sm text-foreground">
            {folder.name}
          </span>

          {isCurrent && (
            <span className="shrink-0 text-[10px] font-medium text-muted-foreground">
              Current
            </span>
          )}

          {isSelected && !isCurrent && (
            <Check className="h-4 w-4 shrink-0 text-primary" />
          )}
        </button>
      </div>

      {expanded && hasChildren && (
        <div className="ml-5 border-l border-border pl-2">
          <FolderTreeNode
            parentId={folder.id}
            selectedFolderId={selectedFolderId}
            currentFolderId={currentFolderId}
            onSelect={onSelect}
          />
        </div>
      )}
    </div>
  )
}

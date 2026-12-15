import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import {
  FileText,
  FolderArchive,
  FolderOpen,
  Loader2,
  SearchX,
  UploadCloud,
} from "lucide-react"
import { toast } from "sonner"

import { PreviewModal } from "@/components/common/PreviewModal"
import { EmptyState } from "@/components/common/EmptyState"
import { ErrorState } from "@/components/common/ErrorState"
import { ConfirmDialog } from "@/components/common/ConfirmDialog"
import { VersionHistoryDialog } from "@/components/documents/VersionHistoryDialog"
import { AiResults } from "@/components/documents/AiResults"
import { TagEditDialog } from "@/components/documents/TagEditDialog"
import { ShareDialog } from "@/components/documents/ShareDialog"
import { MoveDocumentDialog } from "@/components/documents/MoveDocumentDialog"
import { UploadSheet } from "@/components/documents/UploadSheet"
import { DocumentFilters } from "@/components/documents/DocumentFilters"
import {
  DocumentGrid,
  DocumentGridSkeleton,
} from "@/components/documents/DocumentGrid"
import {
  DocumentTable,
  DocumentTableSkeleton,
} from "@/components/documents/DocumentTable"
import { DocumentDetailPanel } from "@/components/documents/DocumentDetailPanel"
import { BulkActionBar } from "@/components/documents/BulkActionBar"
import {
  filterUploadableFiles,
  isFileDrag,
} from "@/components/documents/uploadFiles"
import type {
  DocumentActions,
  DocumentFileKindFilter,
  DocumentStatusFilter,
  DocumentView,
} from "@/components/documents/documentActions"

import { Button } from "@/components/ui/button"

import { useCategories } from "@/hooks/useCategories"
import { useTags } from "@/hooks/useTags"
import {
  useDocuments,
  useDeleteDocument,
  useReprocessDocument,
  downloadDocument,
} from "@/hooks/useDocuments"
import { useFavorites, useToggleFavorite } from "@/hooks/useFavorites"
import { useTogglePin } from "@/hooks/usePin"
import { useAiSearch } from "@/hooks/useAiSearch"
import { useZipDownload } from "@/hooks/useZipDownload"
import { useDebounce } from "@/hooks/useDebounce"
import { useFolderNames } from "@/hooks/useFolderNames"
import { useAuth } from "@/context/AuthContext"
import {
  documentService,
  type DocumentSortKey,
} from "@/services/document.service"
import { cn } from "@/lib/utils"

import type { DocKind, DocumentItem } from "@/types"
import { DOC_KIND_VALUES } from "@/components/documents/keyFields"


const PAGE_SIZE = 24

const FILE_TYPE_VALUES = [
  "PDF",
  "DOCX",
  "XLSX",
  "PPT",
  "IMAGE",
  "VIDEO",
  "ZIP",
  "OTHER",
] as const satisfies readonly DocumentItem["fileType"][]

const STATUS_VALUES = [
  "PROCESSING",
  "READY",
  "FAILED",
] as const satisfies readonly DocumentItem["status"][]

const SORT_KEYS = [
  "title",
  "createdAt",
  "size",
  "fileType",
  "status",
  "category",
  "folder",
  "uploadedBy",
  "documentDate",
  "amount",
  "partyName",
] as const satisfies readonly DocumentSortKey[]

/** Returns the URL value if it is one of the allowed options. */
function parseOption<T extends string>(
  value: string | null,
  options: readonly T[],
): T | undefined {
  return options.find((o) => o === value)
}
const VIEW_STORAGE_KEY = "dms.documents.view"

function readStoredView(): DocumentView {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === "list" ? "list" : "grid"
  } catch {
    return "grid"
  }
}

/** True when a keyboard shortcut should be ignored (user is typing). */
function isTypingTarget(target: EventTarget | null) {
  const el = target as HTMLElement | null
  if (!el) return false
  const tag = el.tagName
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    el.isContentEditable
  )
}


export default function DocumentsPage() {
  const { user, hasRole } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const currentFolderId = searchParams.get("folderId") || undefined
  const categoryFilter = searchParams.get("categoryId") || "all"
  const urlSearch = searchParams.get("search") ?? ""
  const pinnedOnly = searchParams.get("pinned") === "true"
  const tagFilter = searchParams.get("tag") || "all"
  const fileType = parseOption(
    searchParams.get("type"),
    FILE_TYPE_VALUES,
  ) ?? "all"
  const status = parseOption(
    searchParams.get("status"),
    STATUS_VALUES,
  ) ?? "all"
  const docKind = parseOption(searchParams.get("kind"), DOC_KIND_VALUES) ?? "all"
  const sortBy = parseOption(searchParams.get("sort"), SORT_KEYS)
  const sortDir: "asc" | "desc" | undefined = sortBy
    ? searchParams.get("dir") === "asc"
      ? "asc"
      : "desc"
    : undefined

  const isAdmin = hasRole("ADMIN")
  const isCRM =
    user?.department?.trim().toUpperCase() === "CRM" ||
    user?.dept?.name?.trim().toUpperCase() === "CRM"
  const canUpload = isAdmin || isCRM

  const { data: categories } = useCategories()
  const { data: tags } = useTags()

  /* ---------------------------------------------------------
     URL-backed helpers
  --------------------------------------------------------- */

  const updateParams = useCallback(
    (changes: Record<string, string | null>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [key, value] of Object.entries(changes)) {
            if (value === null || value === "") next.delete(key)
            else next.set(key, value)
          }
          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  /* ---------------------------------------------------------
     SEARCH / FILTERS
  --------------------------------------------------------- */

  const [search, setSearch] = useState(urlSearch)
  const debounced = useDebounce(search, 350)

  // Keep the box in sync when the URL changes from outside (e.g. the
  // dashboard search navigates here with ?search=...).
  const [seenUrlSearch, setSeenUrlSearch] = useState(urlSearch)
  if (seenUrlSearch !== urlSearch) {
    setSeenUrlSearch(urlSearch)
    if (urlSearch !== debounced) setSearch(urlSearch)
  }

  // Write the debounced search back to the URL so refresh/back keep it.
  useEffect(() => {
    if (debounced !== urlSearch) updateParams({ search: debounced || null })
    // Only react to the debounced value changing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced])

  const setFileType = (v: DocumentFileKindFilter) =>
    updateParams({ type: v === "all" ? null : v })
  const setStatus = (v: DocumentStatusFilter) =>
    updateParams({ status: v === "all" ? null : v })
  const setDocKind = (v: DocKind | "all") =>
    updateParams({ kind: v === "all" ? null : v })
  const setSort = (
    next: { key: DocumentSortKey; dir: "asc" | "desc" } | null,
  ) =>
    updateParams({
      sort: next?.key ?? null,
      dir: next ? next.dir : null,
    })

  const [view, setViewState] = useState<DocumentView>(readStoredView)
  const setView = (v: DocumentView) => {
    setViewState(v)
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, v)
    } catch {
      /* storage unavailable: keep in memory only */
    }
  }

  const [aiMode, setAiMode] = useState(false)

  /* ---------------------------------------------------------
     PAGING (resets whenever the query changes)
  --------------------------------------------------------- */

  const [page, setPage] = useState(1)
  const queryKey = `${currentFolderId ?? ""}|${categoryFilter}|${tagFilter}|${debounced}|${pinnedOnly}|${fileType}|${status}|${docKind}|${sortBy ?? ""}|${sortDir ?? ""}`
  const [pageQueryKey, setPageQueryKey] = useState(queryKey)
  if (pageQueryKey !== queryKey) {
    setPageQueryKey(queryKey)
    setPage(1)
  }

  const params = useMemo(
    () => ({
      q: debounced || undefined,
      categoryId: categoryFilter === "all" ? undefined : categoryFilter,
      folderId: currentFolderId,
      pinned: pinnedOnly || undefined,
      tagId: tagFilter === "all" ? undefined : tagFilter,
      fileType: fileType === "all" ? undefined : fileType,
      status: status === "all" ? undefined : status,
      docKind: docKind === "all" ? undefined : docKind,
      sortBy,
      sortDir,
      page,
      pageSize: PAGE_SIZE,
    }),
    [
      debounced,
      categoryFilter,
      tagFilter,
      currentFolderId,
      pinnedOnly,
      fileType,
      status,
      docKind,
      sortBy,
      sortDir,
      page,
    ],
  )

  const {
    data,
    isLoading,
    isFetching,
    isError,
    error: listError,
    refetch,
  } = useDocuments(params)

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  // Every filter and the sort order are applied by the API across the
  // whole library, so this is exactly the current page of results.
  const docs = useMemo(() => data?.items ?? [], [data])

  const anyFilterActive =
    fileType !== "all" ||
    status !== "all" ||
    docKind !== "all" ||
    categoryFilter !== "all" ||
    tagFilter !== "all" ||
    pinnedOnly ||
    !!debounced

  const clearFilters = () => {
    updateParams({
      categoryId: null,
      tag: null,
      pinned: null,
      type: null,
      status: null,
      kind: null,
    })
  }

  /* ---------------------------------------------------------
     AI SEARCH
  --------------------------------------------------------- */

  const aiSearch = useAiSearch()

  const runAiSearch = () => {
    if (!search.trim() || aiSearch.isPending) return
    aiSearch.mutate(search.trim())
  }

  /* ---------------------------------------------------------
     MUTATIONS + FAVOURITES
  --------------------------------------------------------- */

  const deleteDoc = useDeleteDocument()
  const reprocess = useReprocessDocument()
  const toggleFav = useToggleFavorite()
  const togglePin = useTogglePin()

  const { data: favorites } = useFavorites()
  const favIds = useMemo(
    () => new Set((favorites ?? []).map((f) => f.id)),
    [favorites],
  )

  const folderNames = useFolderNames(
    useMemo(() => docs.map((d) => d.folderId), [docs]),
  )

  /* ---------------------------------------------------------
     DIALOG / PANEL STATE
  --------------------------------------------------------- */

  const [previewFor, setPreviewFor] = useState<DocumentItem | null>(null)
  const [tagsFor, setTagsFor] = useState<DocumentItem | null>(null)
  const [toDelete, setToDelete] = useState<DocumentItem[] | null>(null)
  const [moveFor, setMoveFor] = useState<DocumentItem[] | null>(null)
  const [versionsFor, setVersionsFor] = useState<DocumentItem | null>(null)

  // The panel follows the latest copy of the document from the list,
  // so pinning or re-processing updates it in place.
  const [detail, setDetail] = useState<DocumentItem | null>(null)
  const [shareFor, setShareFor] = useState<DocumentItem | null>(null)
  const detailDoc = detail
    ? data?.items.find((d) => d.id === detail.id) ?? detail
    : null

  /* ---------------------------------------------------------
     SELECTION
  --------------------------------------------------------- */

  // Keyed by document id, NOT by page or row: the selection survives
  // paging, searching and filtering so it can be built up across pages.
  // The document objects are kept so Move / Delete still work for
  // selected documents that are no longer on screen.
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

  const clearSelection = () => setSelection(new Map())

  const unselect = (ids: string[]) =>
    setSelection((prev) => {
      if (!ids.some((id) => prev.has(id))) return prev
      const next = new Map(prev)
      ids.forEach((id) => next.delete(id))
      return next
    })

  /* ---------------------------------------------------------
     BULK ACTIONS
  --------------------------------------------------------- */

  const zip = useZipDownload()

  // One file: the normal signed-URL download. Two or more: one ZIP,
  // built and streamed by the server.
  const downloadSelected = () => {
    if (!selectedDocs.length) return

    if (selectedDocs.length === 1) {
      void downloadDocument(selectedDocs[0].id)
      return
    }

    void zip.download(
      { documentIds: selectedDocs.map((d) => d.id) },
      `${selectedDocs.length} documents`,
    )
  }

  // "Download all as ZIP" for the current category / folder / filters.
  const zipFilter = useMemo(
    () => ({
      q: params.q,
      categoryId: params.categoryId,
      folderId: params.folderId,
      // A folder download includes its sub-folders, keeping the structure.
      includeSubfolders: params.folderId ? true : undefined,
      tagId: params.tagId,
      pinned: params.pinned,
      fileType: params.fileType,
      status: params.status,
      docKind: params.docKind,
    }),
    [params],
  )
  const canZipAll =
    !aiMode && total > 0 && (!!currentFolderId || categoryFilter !== "all")
  const zipAllLabel = currentFolderId
    ? "this folder"
    : categories?.find((c) => c.id === categoryFilter)?.name ?? "this category"

  const downloadAll = () =>
    void zip.download(
      { filter: zipFilter },
      currentFolderId
        ? "this folder and its sub-folders"
        : `${total.toLocaleString()} document${total === 1 ? "" : "s"}`,
    )

  const [bulkDeleting, setBulkDeleting] = useState(false)

  const confirmDelete = async () => {
    if (!toDelete?.length) return

    if (toDelete.length === 1) {
      deleteDoc.mutate(toDelete[0].id, {
        onSuccess: () => {
          if (detail?.id === toDelete[0].id) setDetail(null)
          unselect([toDelete[0].id])
          setToDelete(null)
        },
      })
      return
    }

    // Several at once: call the API directly so we show one summary toast.
    setBulkDeleting(true)
    const results = await Promise.allSettled(
      toDelete.map((d) => documentService.remove(d.id)),
    )
    setBulkDeleting(false)

    const failed = results.filter((r) => r.status === "rejected").length
    const deleted = results.length - failed

    await refetch()

    if (failed === 0) toast.success(`Deleted ${deleted} documents`)
    else if (deleted > 0)
      toast.warning(`Deleted ${deleted}, but ${failed} couldn't be deleted`)
    else toast.error("Couldn't delete the selected documents")

    // Keep the ones that failed selected so they can be retried.
    unselect(
      toDelete
        .filter((_, i) => results[i].status === "fulfilled")
        .map((d) => d.id),
    )
    setToDelete(null)
  }

  /* ---------------------------------------------------------
     DOCUMENT ACTIONS (admin-only ones only for admins)
  --------------------------------------------------------- */

  const actions: DocumentActions = {
    onOpen: (doc) => setDetail(doc),
    // Opens the Share dialog (expiry, optional password, view limit).
    onShare: (doc) => setShareFor(doc),
    onPreview: (doc) => setPreviewFor(doc),
    onDownload: (doc) => downloadDocument(doc.id),
    onToggleFavorite: (doc) => toggleFav.mutate(doc.id),
    onAskAi: (doc) =>
      navigate(
        `/ai-search?${new URLSearchParams({
          documentId: doc.id,
          title: doc.title,
        })}`,
      ),
    ...(isAdmin && {
      onTogglePin: (doc: DocumentItem) => togglePin.mutate(doc.id),
      onEditTags: (doc: DocumentItem) => setTagsFor(doc),
      onReprocess: (doc: DocumentItem) => reprocess.mutate(doc.id),
      onVersions: (doc: DocumentItem) => setVersionsFor(doc),
      onMove: (doc: DocumentItem) => setMoveFor([doc]),
      onDelete: (doc: DocumentItem) => setToDelete([doc]),
    }),
  }

  const retryingId = reprocess.isPending ? reprocess.variables ?? null : null

  /* ---------------------------------------------------------
     UPLOAD SHEET + DROP ANYWHERE
  --------------------------------------------------------- */

  const [uploadOpen, setUploadOpen] = useState(false)
  const [droppedFiles, setDroppedFiles] = useState<File[]>([])
  const [dropKey, setDropKey] = useState(0)
  const [pageDragging, setPageDragging] = useState(false)
  const dragDepth = useRef(0)

  const openUpload = useCallback((files: File[] = []) => {
    setDroppedFiles(files)
    setDropKey((k) => k + 1)
    setUploadOpen(true)
  }, [])

  // ?upload=1 (from the dashboard) opens the sheet straight away.
  const wantsUpload = searchParams.get("upload") === "1"
  useEffect(() => {
    if (!wantsUpload) return
    updateParams({ upload: null })
    if (canUpload) openUpload()
  }, [wantsUpload, canUpload, openUpload, updateParams])

  useEffect(() => {
    if (!canUpload) return

    const onDragEnter = (e: DragEvent) => {
      if (!isFileDrag(e)) return
      e.preventDefault()
      dragDepth.current++
      setPageDragging(true)
    }
    const onDragOver = (e: DragEvent) => {
      if (isFileDrag(e)) e.preventDefault()
    }
    const onDragLeave = (e: DragEvent) => {
      if (!isFileDrag(e)) return
      dragDepth.current = Math.max(0, dragDepth.current - 1)
      if (dragDepth.current === 0) setPageDragging(false)
    }
    const onDrop = (e: DragEvent) => {
      if (!isFileDrag(e)) return
      e.preventDefault()
      dragDepth.current = 0
      setPageDragging(false)
      const files = filterUploadableFiles(Array.from(e.dataTransfer?.files ?? []))
      if (files.length) openUpload(files)
    }

    window.addEventListener("dragenter", onDragEnter)
    window.addEventListener("dragover", onDragOver)
    window.addEventListener("dragleave", onDragLeave)
    window.addEventListener("drop", onDrop)
    return () => {
      window.removeEventListener("dragenter", onDragEnter)
      window.removeEventListener("dragover", onDragOver)
      window.removeEventListener("dragleave", onDragLeave)
      window.removeEventListener("drop", onDrop)
    }
  }, [canUpload, openUpload])

  /* ---------------------------------------------------------
     KEYBOARD SHORTCUTS: "/" search, "u" upload
  --------------------------------------------------------- */

  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (isTypingTarget(e.target)) return
      // Leave keys alone while a dialog or sheet is open.
      if (document.querySelector("[role='dialog']")) return

      if (e.key === "/") {
        e.preventDefault()
        searchRef.current?.focus()
      } else if ((e.key === "u" || e.key === "U") && canUpload) {
        e.preventDefault()
        openUpload()
      }
    }

    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [canUpload, openUpload])

  /* ---------------------------------------------------------
     RENDER
  --------------------------------------------------------- */

  const subtitle = isLoading
    ? "Loading your library…"
    : `${total.toLocaleString()} document${total === 1 ? "" : "s"}${
        debounced ? ` matching “${debounced}”` : ""
      }`

  return (
    <>
      {/* HEADER */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">
            Documents
          </h1>
          <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
            {subtitle}
          </p>
        </div>

        {canUpload && (
          <Button onClick={() => openUpload()} className="shrink-0">
            <UploadCloud className="h-4 w-4" />
            Upload
            <kbd className="ml-1 hidden rounded border border-primary-foreground/30 px-1 text-[10px] font-medium opacity-80 sm:inline">
              U
            </kbd>
          </Button>
        )}
      </div>

      {currentFolderId && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm">
          <FolderOpen className="h-4 w-4 text-primary" />
          <span className="text-muted-foreground">
            Showing documents in this folder
          </span>
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto h-7 px-2 text-xs"
            onClick={() => updateParams({ folderId: null })}
          >
            Show all documents
          </Button>
        </div>
      )}

      {canZipAll && (
        <div className="mb-4 flex justify-end">
          <Button
            size="sm"
            variant="outline"
            onClick={downloadAll}
            disabled={zip.pending}
            title={
              anyFilterActive
                ? "Includes every document matching the current search and filters, on all pages"
                : undefined
            }
          >
            {zip.pending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FolderArchive className="h-4 w-4" />
            )}
            {currentFolderId
              ? "Download folder as ZIP (incl. sub-folders)"
              : `Download all in ${zipAllLabel} as ZIP (${total.toLocaleString()})`}
          </Button>
        </div>
      )}

      <DocumentFilters
        ref={searchRef}
        search={search}
        onSearchChange={setSearch}
        aiMode={aiMode}
        onAiModeChange={(v) => {
          setAiMode(v)
          aiSearch.reset()
        }}
        onAiSearch={runAiSearch}
        aiPending={aiSearch.isPending}
        categories={categories}
        category={categoryFilter}
        onCategoryChange={(v) =>
          updateParams({ categoryId: v === "all" ? null : v })
        }
        tags={tags}
        tag={tagFilter}
        onTagChange={(v) => updateParams({ tag: v === "all" ? null : v })}
        fileType={fileType}
        onFileTypeChange={setFileType}
        status={status}
        onStatusChange={setStatus}
        docKind={docKind}
        onDocKindChange={setDocKind}
        pinnedOnly={pinnedOnly}
        onPinnedOnlyChange={(v) => updateParams({ pinned: v ? "true" : null })}
        onClearFilters={clearFilters}
        view={view}
        onViewChange={setView}
      />

      {aiMode ? (
        <AiResults
          pending={aiSearch.isPending}
          data={aiSearch.data}
          onDownload={downloadDocument}
        />
      ) : isLoading ? (
        view === "list" ? (
          <DocumentTableSkeleton />
        ) : (
          <DocumentGridSkeleton />
        )
      ) : isError ? (
        <ErrorState
          title="Couldn't load documents"
          error={listError}
          onRetry={() => refetch()}
          retrying={isFetching}
        />
      ) : !docs.length ? (
        anyFilterActive ? (
          <EmptyState
            icon={SearchX}
            title="No documents match"
            description="Try a different search, or clear the filters."
            action={
              <Button
                variant="outline"
                onClick={() => {
                  clearFilters()
                  setSearch("")
                }}
              >
                Clear search &amp; filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={FileText}
            title={
              currentFolderId
                ? "This folder is empty"
                : "No documents yet"
            }
            description={
              canUpload
                ? "Upload your first document, or drag files anywhere on this page."
                : "Documents shared with you will appear here."
            }
            action={
              canUpload ? (
                <Button onClick={() => openUpload()}>
                  <UploadCloud className="h-4 w-4" />
                  Upload documents
                </Button>
              ) : undefined
            }
          />
        )
      ) : view === "list" ? (
        <DocumentTable
          docs={docs}
          sort={sortBy && sortDir ? { key: sortBy, dir: sortDir } : null}
          onSortChange={setSort}
          favIds={favIds}
          selected={selected}
          onToggleSelect={toggleSelect}
          onToggleSelectAll={toggleSelectAll}
          actions={actions}
          folderNames={folderNames}
          retryingId={retryingId}
          dimmed={isFetching}
        />
      ) : (
        <DocumentGrid
          docs={docs}
          favIds={favIds}
          selected={selected}
          onToggleSelect={toggleSelect}
          actions={actions}
          retryingId={retryingId}
          dimmed={isFetching}
        />
      )}

      {/* PAGINATION */}
      {!aiMode && !isError && totalPages > 1 && (
        <nav
          aria-label="Pagination"
          className="mt-6 flex flex-wrap items-center justify-center gap-2"
        >
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </nav>
      )}

      {!aiMode && (
        <BulkActionBar
          count={selectedDocs.length}
          offPageCount={offPageCount}
          onDownload={downloadSelected}
          downloading={zip.pending}
          onMove={isAdmin ? () => setMoveFor(selectedDocs) : undefined}
          onDelete={isAdmin ? () => setToDelete(selectedDocs) : undefined}
          onClear={clearSelection}
        />
      )}

      {/* DROP-ANYWHERE OVERLAY */}
      {canUpload && pageDragging && !uploadOpen && (
        <div
          className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center bg-background/70 p-6"
          aria-hidden="true"
        >
          <div
            className={cn(
              "flex flex-col items-center rounded-2xl border-2 border-dashed border-primary bg-card px-10 py-8 text-center shadow-elevated",
            )}
          >
            <UploadCloud className="mb-3 h-8 w-8 text-primary" />
            <p className="font-display text-base font-semibold">
              Drop to upload
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {currentFolderId
                ? "Files will go into this folder"
                : "One file opens the details form; several upload together"}
            </p>
          </div>
        </div>
      )}

      {/* PANELS + DIALOGS */}
      {canUpload && (
        <UploadSheet
          open={uploadOpen}
          onOpenChange={setUploadOpen}
          categories={categories}
          folderId={currentFolderId}
          droppedFiles={droppedFiles}
          dropKey={dropKey}
        />
      )}

      <DocumentDetailPanel
        doc={detailDoc}
        onClose={() => setDetail(null)}
        actions={actions}
        isFavorite={detailDoc ? favIds.has(detailDoc.id) : false}
        folderName={
          detailDoc?.folderId ? folderNames.get(detailDoc.folderId) : undefined
        }
        retrying={!!detailDoc && retryingId === detailDoc.id}
      />

      <ConfirmDialog
        open={!!toDelete?.length}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={
          toDelete && toDelete.length > 1
            ? `Delete ${toDelete.length} documents?`
            : `Delete "${toDelete?.[0]?.title}"?`
        }
        description="This removes them from the library. This can't be undone."
        confirmLabel={
          toDelete && toDelete.length > 1
            ? `Delete ${toDelete.length} documents`
            : "Delete document"
        }
        destructive
        loading={deleteDoc.isPending || bulkDeleting}
        onConfirm={() => void confirmDelete()}
      />

      <PreviewModal
        docId={previewFor?.id ?? null}
        docTitle={previewFor?.title}
        fileType={previewFor?.fileType}
        onClose={() => setPreviewFor(null)}
        onDownload={
          previewFor
            ? () => {
                downloadDocument(previewFor.id)
                setPreviewFor(null)
              }
            : undefined
        }
      />

      <TagEditDialog doc={tagsFor} onClose={() => setTagsFor(null)} />

      <ShareDialog
        doc={shareFor}
        onOpenChange={(open) => {
          if (!open) setShareFor(null)
        }}
      />

      <MoveDocumentDialog
        doc={moveFor}
        currentFolderId={
          moveFor?.length === 1
            ? moveFor[0].folderId ?? currentFolderId ?? null
            : currentFolderId ?? null
        }
        onClose={() => {
          if ((moveFor?.length ?? 0) > 1) clearSelection()
          setMoveFor(null)
        }}
      />

      <VersionHistoryDialog
        doc={versionsFor}
        onClose={() => setVersionsFor(null)}
      />
    </>
  )
}

import { useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"

import {
  Folder,
  FolderPlus,
  ChevronRight,
  ArrowLeft,
  Pencil,
  Trash2,
  Check,
  X,
  Loader2,
  FileText,
  Eye,
  Download,
  History,
} from "lucide-react"

import { PageHeader } from "@/components/common/PageHeader"
import { EmptyState } from "@/components/common/EmptyState"
import { ErrorState } from "@/components/common/ErrorState"
import { ConfirmDialog } from "@/components/common/ConfirmDialog"
import { PreviewModal } from "@/components/common/PreviewModal"
import { FileTypeIcon } from "@/components/common/FileTypeIcon"
import { VersionHistoryDialog } from "@/components/documents/VersionHistoryDialog"

import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"

import {
  useCreateFolder,
  useDeleteFolder,
  useFolders,
  useRenameFolder,
} from "@/hooks/useFolders"

import {
  useDocuments,
  downloadDocument,
} from "@/hooks/useDocuments"

import { useFolderChain, withFreshNames } from "@/hooks/useFolderChain"

import { useAuth } from "@/context/AuthContext"

import type { DocumentItem } from "@/types"

interface BreadcrumbItem {
  id: string
  name: string
}

const FOLDER_DOCS_PAGE_SIZE = 24

/**
 * The open folder and its breadcrumb trail live in the URL (?path=…)
 * so refresh, the browser Back button and shared links all work.
 */
function parseTrail(raw: string | null): BreadcrumbItem[] {
  if (!raw) return []

  try {
    const value: unknown = JSON.parse(raw)

    if (!Array.isArray(value)) return []

    return value.filter(
      (item): item is BreadcrumbItem =>
        typeof item?.id === "string" &&
        typeof item?.name === "string",
    )
  } catch {
    return []
  }
}

export default function FoldersPage() {
  const { user } = useAuth()

  const isAdmin = user?.role === "ADMIN"

  const [searchParams, setSearchParams] =
    useSearchParams()

  const rawTrail = searchParams.get("path")

  const urlTrail = useMemo(
    () => parseTrail(rawTrail),
    [rawTrail],
  )

  const currentFolderId =
    urlTrail[urlTrail.length - 1]?.id ?? null

  // The URL keeps the names from when each folder was opened; show the
  // current names (e.g. after a rename) once they have loaded.
  const { data: folderChain } = useFolderChain(currentFolderId)

  const breadcrumbs = useMemo(
    () => withFreshNames(urlTrail, folderChain),
    [urlTrail, folderChain],
  )

  // The documents page belongs to the folder it was chosen in, so it
  // starts at 1 in every folder, including after the browser Back button.
  const [docPageState, setDocPageState] = useState({
    folderId: currentFolderId,
    page: 1,
  })
  const docPage =
    docPageState.folderId === currentFolderId ? docPageState.page : 1
  const setDocPage = (page: number) =>
    setDocPageState({ folderId: currentFolderId, page })

  // Each navigation is a history entry, so Back steps out of a folder
  const setTrail = (trail: BreadcrumbItem[]) => {
    setSearchParams(
      trail.length
        ? { path: JSON.stringify(trail) }
        : {},
    )
  }

  const [showCreate, setShowCreate] =
    useState(false)

  const [newFolderName, setNewFolderName] =
    useState("")

  const [editingId, setEditingId] =
    useState<string | null>(null)

  const [editingName, setEditingName] =
    useState("")

  const [toDelete, setToDelete] =
    useState<{
      id: string
      name: string
    } | null>(null)

  const [previewFor, setPreviewFor] =
    useState<DocumentItem | null>(null)

  const [versionsFor, setVersionsFor] =
    useState<DocumentItem | null>(null)

  const {
    data: folders,
    isLoading,
    isError,
    error: foldersError,
    refetch: refetchFolders,
    isFetching: foldersFetching,
  } = useFolders(currentFolderId)

  // Documents are only shown to non-admins inside a folder with no
  // subfolders, so only fetch them then (never the whole library at root).
  const showFolderDocuments =
    !isAdmin &&
    !!currentFolderId &&
    !isLoading &&
    !isError &&
    !folders?.length

  /*
   * Documents are loaded for the current folder.
   *
   * We only display them for normal users when the
   * current folder has no subfolders.
   *
   * Admin keeps the existing folder-management view.
   */
  const {
    data: documentData,
    isLoading: documentsLoading,
    isError: documentsError,
    error: documentsErrorValue,
    refetch: refetchDocuments,
    isFetching: documentsFetching,
  } = useDocuments(
    {
      folderId: currentFolderId ?? undefined,
      page: docPage,
      pageSize: FOLDER_DOCS_PAGE_SIZE,
    },
    { enabled: showFolderDocuments },
  )

  const docTotalPages = Math.max(
    1,
    Math.ceil(
      (documentData?.total ?? 0) /
        FOLDER_DOCS_PAGE_SIZE,
    ),
  )

  const createFolder = useCreateFolder()
  const renameFolder = useRenameFolder()
  const deleteFolder = useDeleteFolder()

  const currentTitle = useMemo(() => {
    if (!currentFolderId) return "Folders"

    return (
      breadcrumbs[breadcrumbs.length - 1]?.name ??
      "Folder"
    )
  }, [currentFolderId, breadcrumbs])

  const currentDocuments =
    documentData?.items ?? []

  const hasSubfolders =
    !!folders?.length

  const hasDocuments =
    currentDocuments.length > 0

  const openFolder = (
    id: string,
    name: string,
  ) => {
    setTrail([
      ...breadcrumbs,
      { id, name },
    ])

    setShowCreate(false)
    setEditingId(null)
  }

  const goBack = () => {
    if (!currentFolderId) return

    setTrail(breadcrumbs.slice(0, -1))

    setShowCreate(false)
    setEditingId(null)
  }

  const goToBreadcrumb = (
    index: number,
  ) => {
    if (index < 0) {
      setTrail([])
      return
    }

    setTrail(
      breadcrumbs.slice(
        0,
        index + 1,
      ),
    )

    setShowCreate(false)
    setEditingId(null)
  }

  const handleCreate = () => {
    const name =
      newFolderName.trim()

    if (!name) return

    createFolder.mutate(
      {
        name,
        parentId: currentFolderId,
      },
      {
        onSuccess: () => {
          setNewFolderName("")
          setShowCreate(false)
        },
      },
    )
  }

  const startRename = (
    id: string,
    name: string,
  ) => {
    setEditingId(id)
    setEditingName(name)
  }

  const saveRename = (
    id: string,
  ) => {
    const name =
      editingName.trim()

    if (!name) return

    renameFolder.mutate(
      {
        id,
        name,
      },
      {
        onSuccess: () => {
          setEditingId(null)
          setEditingName("")
        },
      },
    )
  }

  return (
    <>
      <PageHeader
        title={currentTitle}
        subtitle="Organize documents into folders and unlimited subfolders."
      />

      {/* Breadcrumb / navigation */}
      <div className="mb-5 flex flex-wrap items-center gap-1 text-sm">
        <Button
          variant="ghost"
          size="sm"
          className="h-8 px-2"
          onClick={() =>
            goToBreadcrumb(-1)
          }
        >
          <Folder className="mr-1.5 h-4 w-4" />
          Root
        </Button>

        {breadcrumbs.map(
          (item, index) => (
            <div
              key={item.id}
              className="flex items-center"
            >
              <ChevronRight className="h-4 w-4 text-muted-foreground" />

              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2"
                onClick={() =>
                  goToBreadcrumb(index)
                }
              >
                {item.name}
              </Button>
            </div>
          ),
        )}
      </div>

      {/* Toolbar */}
      <Card className="mb-6 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            {currentFolderId && (
              <Button
                variant="outline"
                size="sm"
                onClick={goBack}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back
              </Button>
            )}

            <span className="text-sm text-muted-foreground">
              {folders?.length ?? 0}{" "}
              {(folders?.length ?? 0) ===
              1
                ? "folder"
                : "folders"}
            </span>
          </div>

          {isAdmin && (
            <Button
              variant="flame"
              size="sm"
              onClick={() =>
                setShowCreate(
                  (value) => !value,
                )
              }
            >
              <FolderPlus className="mr-2 h-4 w-4" />
              New folder
            </Button>
          )}
        </div>

        {isAdmin && showCreate && (
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Input
              value={newFolderName}
              onChange={(e) =>
                setNewFolderName(
                  e.target.value,
                )
              }
              placeholder={
                currentFolderId
                  ? "New subfolder name"
                  : "New folder name"
              }
              autoFocus
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  handleCreate()
                }

                if (e.key === "Escape") {
                  setShowCreate(false)
                  setNewFolderName("")
                }
              }}
            />

            <Button
              onClick={handleCreate}
              disabled={
                !newFolderName.trim() ||
                createFolder.isPending
              }
            >
              {createFolder.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}

              Create
            </Button>

            <Button
              variant="ghost"
              onClick={() => {
                setShowCreate(false)
                setNewFolderName("")
              }}
              aria-label="Cancel new folder"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}
      </Card>

      {/* Folder loading */}
      {isLoading && (
        <div className="space-y-3">
          {Array.from({
            length: 5,
          }).map((_, index) => (
            <Skeleton
              key={index}
              className="h-20 rounded-2xl"
            />
          ))}
        </div>
      )}

      {/* Folder error */}
      {isError && (
        <ErrorState
          title="Couldn't load folders"
          error={foldersError}
          onRetry={() => refetchFolders()}
          retrying={foldersFetching}
        />
      )}

      {/* =====================================================
          NORMAL USER - FINAL FOLDER DOCUMENTS
         ===================================================== */}

      {!isAdmin &&
        !isLoading &&
        !isError &&
        currentFolderId &&
        !hasSubfolders && (
          <>
            {documentsLoading ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({
                  length: 6,
                }).map((_, index) => (
                  <Skeleton
                    key={index}
                    className="h-48 rounded-2xl"
                  />
                ))}
              </div>
            ) : documentsError ? (
              <ErrorState
                title="Couldn't load documents"
                error={documentsErrorValue}
                onRetry={() => refetchDocuments()}
                retrying={documentsFetching}
              />
            ) : hasDocuments ? (
              <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {currentDocuments.map(
                  (doc) => (
                    <Card
                      key={doc.id}
                      className="group flex h-full min-w-0 flex-col rounded-2xl p-4 transition-all hover:-translate-y-0.5 hover:shadow-card"
                    >
                      {/* Document header */}
                      <div className="flex min-w-0 items-start gap-3">
                        <FileTypeIcon
                          type={doc.fileType}
                          className="h-11 w-11 shrink-0"
                        />

                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">
                            {doc.title}
                          </p>

                          <p className="mt-1 truncate text-xs text-muted-foreground">
                            {doc.fileName}
                          </p>
                        </div>
                      </div>

                      {/* Document info */}
                      <div className="mt-4 flex-1">
                        {doc.category?.name && (
                          <span className="inline-flex rounded-full border px-2 py-1 text-xs text-muted-foreground">
                            {doc.category.name}
                          </span>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="mt-4 flex items-center gap-2 border-t pt-3">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() =>
                            setPreviewFor(doc)
                          }
                        >
                          <Eye className="mr-2 h-4 w-4" />
                          Preview
                        </Button>

                        {/* Anyone who can view a document can see its
                            versions; only admins can restore one (the
                            dialog handles that). */}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setVersionsFor(doc)
                          }
                          title="Version history"
                          aria-label={`Version history of ${doc.title}`}
                        >
                          <History className="h-4 w-4" />
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            downloadDocument(
                              doc.id,
                            )
                          }
                          title="Download"
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                      </div>
                    </Card>
                  ),
                )}
              </div>

              {docTotalPages > 1 && (
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={docPage <= 1}
                    onClick={() => setDocPage(docPage - 1)}
                  >
                    Previous
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Page {docPage} of {docTotalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={docPage >= docTotalPages}
                    onClick={() => setDocPage(docPage + 1)}
                  >
                    Next
                  </Button>
                </div>
              )}
              </>
            ) : (
              <EmptyState
                icon={FileText}
                title="No documents in this folder"
                description="There are no documents available in this folder."
              />
            )}
          </>
        )}

      {/* =====================================================
          ADMIN / FOLDER LIST
         ===================================================== */}

      {!isLoading &&
        !isError &&
        !!folders?.length && (
          <div className="space-y-3">
            {folders.map((folder) => (
              <Card
                key={folder.id}
                className="flex items-center gap-3 p-4 transition-shadow hover:shadow-card"
              >
                <button
                  type="button"
                  onClick={() =>
                    openFolder(
                      folder.id,
                      folder.name,
                    )
                  }
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                    <Folder className="h-5 w-5 text-primary" />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {folder.name}
                    </span>

                    <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span>
                        {folder.childCount ??
                          0}{" "}
                        {(folder.childCount ??
                          0) === 1
                          ? "subfolder"
                          : "subfolders"}
                      </span>

                      <span>•</span>

                      <span className="flex items-center gap-1">
                        <FileText className="h-3 w-3" />

                        {folder.documentCount ??
                          0}{" "}
                        {(folder.documentCount ??
                          0) === 1
                          ? "document"
                          : "documents"}
                      </span>
                    </span>
                  </span>

                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                </button>

                {/* Open documents */}
                {/* Hidden (so not focusable) on small screens */}
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="hidden shrink-0 sm:inline-flex"
                >
                  <Link
                    to={`/documents?folderId=${encodeURIComponent(
                      folder.id,
                    )}`}
                  >
                    Open documents
                  </Link>
                </Button>

                {/* Admin editing */}
                {editingId === folder.id ? (
                  <div className="flex items-center gap-2">
                    <Input
                      value={editingName}
                      onChange={(e) =>
                        setEditingName(
                          e.target.value,
                        )
                      }
                      onKeyDown={(e) => {
                        if (
                          e.key ===
                          "Enter"
                        ) {
                          saveRename(
                            folder.id,
                          )
                        }

                        if (
                          e.key ===
                          "Escape"
                        ) {
                          setEditingId(
                            null,
                          )
                        }
                      }}
                      autoFocus
                      className="h-9 w-40 sm:w-56"
                    />

                    <Button
                      size="icon"
                      className="h-9 w-9"
                      disabled={
                        renameFolder.isPending
                      }
                      onClick={() =>
                        saveRename(
                          folder.id,
                        )
                      }
                      aria-label="Save folder name"
                    >
                      {renameFolder.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Check className="h-4 w-4" />
                      )}
                    </Button>

                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-9 w-9"
                      onClick={() =>
                        setEditingId(null)
                      }
                      aria-label="Cancel rename"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  isAdmin && (
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-9 w-9 text-muted-foreground"
                        onClick={() =>
                          startRename(
                            folder.id,
                            folder.name,
                          )
                        }
                        aria-label={`Rename ${folder.name}`}
                        title="Rename"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>

                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-9 w-9 text-destructive hover:bg-destructive/10"
                        onClick={() =>
                          setToDelete({
                            id: folder.id,
                            name: folder.name,
                          })
                        }
                        aria-label={`Delete ${folder.name}`}
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )
                )}
              </Card>
            ))}
          </div>
        )}

      {/* =====================================================
          ROOT EMPTY STATE
         ===================================================== */}

      {!isLoading &&
        !isError &&
        !currentFolderId &&
        !folders?.length && (
          <EmptyState
            icon={Folder}
            title="No folders yet"
            description={
              isAdmin
                ? "Create a folder to start organizing your documents."
                : "No folders have been created yet."
            }
          />
        )}

      {/* =====================================================
          ADMIN - FOLDER WITH NO SUBFOLDERS
         ===================================================== */}

      {isAdmin &&
        !isLoading &&
        !isError &&
        currentFolderId &&
        !hasSubfolders && (
          <EmptyState
            icon={Folder}
            title="No subfolders here"
            description="Use New folder to add a subfolder, or open this folder's documents."
            action={
              <Button asChild variant="outline">
                <Link
                  to={`/documents?folderId=${encodeURIComponent(
                    currentFolderId,
                  )}`}
                >
                  <FileText className="h-4 w-4" />
                  Open documents
                </Link>
              </Button>
            }
          />
        )}

      {/* Delete confirmation */}
      <ConfirmDialog
        open={!!toDelete}
        onOpenChange={(open) => {
          if (!open) {
            setToDelete(null)
          }
        }}
        title={`Delete "${toDelete?.name}"?`}
        description="Only empty folders can be deleted. Documents and subfolders must be moved first."
        confirmLabel="Delete folder"
        destructive
        loading={deleteFolder.isPending}
        onConfirm={() => {
          if (!toDelete) return

          deleteFolder.mutate(
            toDelete.id,
            {
              onSuccess: () =>
                setToDelete(null),
            },
          )
        }}
      />

      {/* Document preview */}
      <PreviewModal
        docId={
          previewFor?.id ?? null
        }
        docTitle={
          previewFor?.title
        }
        fileType={
          previewFor?.fileType
        }
        onClose={() =>
          setPreviewFor(null)
        }
        onDownload={
          previewFor
            ? () => {
                downloadDocument(
                  previewFor.id,
                )

                setPreviewFor(null)
              }
            : undefined
        }
      />

      {/* Version history */}
      <VersionHistoryDialog
        doc={versionsFor}
        onClose={() => setVersionsFor(null)}
      />
    </>
  )
}
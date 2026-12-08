import { useState, useRef } from "react"
import { UploadCloud, FileText, X, Loader2 } from "lucide-react"

import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useBulkUpload } from "@/hooks/useDocuments"
import { cn, formatBytes } from "@/lib/utils"
import { BULK_UPLOAD_MAX_FILES, MAX_UPLOAD_MB } from "@/config/upload"
import { filterUploadableFiles, UPLOAD_ACCEPT } from "./uploadFiles"

/**
 * Multi-file upload card. Files whose name matches an existing
 * document are automatically saved as a new version of that document;
 * identical re-uploads are skipped.
 */
export function BulkUploadCard({
  categories,
  folderId,
  initialFiles,
  embedded = false,
}: {
  categories?: { id: string; name: string }[]
  folderId?: string
  /** Already-validated files to start with (e.g. dropped on the page). */
  initialFiles?: File[]
  /** Render without the card frame, e.g. inside the upload sheet. */
  embedded?: boolean
}) {
  const [files, setFiles] = useState<File[]>(() => initialFiles ?? [])
  const [categoryId, setCategoryId] = useState<string>("")
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const bulk = useBulkUpload((p) => setProgress(p))

  // Check size and count up front: one oversized file would otherwise
  // make the server reject the whole batch after it has been uploaded.
  const addFiles = (list: FileList | null) => {
    if (!list) return

    const accepted = filterUploadableFiles(
      Array.from(list),
      BULK_UPLOAD_MAX_FILES - files.length,
    )

    if (accepted.length) {
      setFiles((prev) => [...prev, ...accepted])
    }

    // Allow picking the same file again after removing it
    if (inputRef.current) inputRef.current.value = ""
  }

  const submit = () => {
    if (!files.length) return

    setProgress(0)

    bulk.mutate(
      {
        files,
        categoryId: categoryId || undefined,
        folderId,
      },
      {
        onSuccess: (data) => {
          // Keep failed files selected so the user can retry just those
          const failed = new Set(
            data.results
              .filter((r) => r.status === "failed")
              .map((r) => r.fileName),
          )
          setFiles((prev) => prev.filter((f) => failed.has(f.name)))
          setProgress(null)
        },
        onError: () => setProgress(null),
      },
    )
  }

  const Frame = embedded ? "div" : Card

  return (
    <Frame className={embedded ? undefined : "mb-6 p-5 sm:p-6"}>
      {!embedded && (
        <h2 className="mb-1 font-display text-base font-semibold">
          Bulk upload
        </h2>
      )}

      <p className="mb-4 text-xs text-muted-foreground">
        Add up to {BULK_UPLOAD_MAX_FILES} files at once, {MAX_UPLOAD_MB} MB each. Each file's name becomes its title.
        Re-uploading a file with the same name updates it as a new version;
        identical files are skipped.
      </p>

      {/* DROPZONE */}
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          addFiles(e.dataTransfer.files)
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        aria-label="Choose files to upload, or drag and drop them here"
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            inputRef.current?.click()
          }
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-6 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          dragging
            ? "border-primary bg-primary/5"
            : "border-border hover:border-primary/40 hover:bg-muted/40",
        )}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          accept={UPLOAD_ACCEPT}
          onChange={(e) => addFiles(e.target.files)}
        />

        <UploadCloud className="mb-2 h-6 w-6 text-primary" />

        <p className="text-sm font-medium">
          Drag &amp; drop multiple files, or click to browse
        </p>
      </div>

      {/* SELECTED FILES */}
      {files.length > 0 && (
        <div className="mt-4 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">
              {files.length} file(s) selected
            </p>

            <Button size="sm" variant="ghost" onClick={() => setFiles([])}>
              Clear all
            </Button>
          </div>

          <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
            {files.map((f, i) => (
              <div
                key={`${f.name}-${f.size}-${f.lastModified}-${i}`}
                className="flex min-w-0 items-center gap-2 text-sm"
              >
                <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />

                <span className="min-w-0 flex-1 truncate">{f.name}</span>

                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatBytes(f.size)}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    setFiles((prev) =>
                      prev.filter((_, idx) => idx !== i),
                    )
                  }
                  className="shrink-0 text-muted-foreground hover:text-destructive"
                  aria-label={`Remove ${f.name}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* BULK OPTIONS */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger className="sm:w-56">
                <SelectValue placeholder="Category for all (optional)" />
              </SelectTrigger>

              <SelectContent>
                {categories?.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              variant="flame"
              onClick={submit}
              disabled={bulk.isPending}
            >
              {bulk.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UploadCloud className="h-4 w-4" />
              )}
              Upload {files.length} file(s)
            </Button>
          </div>

          {/* PROGRESS */}
          {progress !== null && (
            <div className="space-y-1">
              <Progress value={progress} />
              <p className="text-xs text-muted-foreground">
                Uploading… {progress}%
              </p>
            </div>
          )}
        </div>
      )}
    </Frame>
  )
}

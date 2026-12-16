import { useCallback, useEffect, useRef, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { FolderOpen, Loader2, UploadCloud, X } from "lucide-react"
import { toast } from "sonner"

import { FileTypeIcon } from "@/components/common/FileTypeIcon"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Textarea } from "@/components/ui/textarea"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { UploadLimits } from "@/config/upload"
import { useUploadDocument } from "@/hooks/useDocuments"
import { useUploadLimits } from "@/hooks/useUploadLimits"
import { cn, formatBytes } from "@/lib/utils"
import type { Category } from "@/types"

import { BulkUploadCard } from "./BulkUploadCard"
import { isLegacyPpt, UPLOAD_ACCEPT } from "./uploadFiles"

const schema = z.object({
  title: z.string().min(1, "Enter a title"),
  keyword: z.string().optional(),
  categoryId: z.string().optional(),
  description: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

const titleFromName = (name: string) => name.replace(/\.[^.]+$/, "")

/**
 * Right-side sheet for uploading: one file with full details, or many
 * files at once. Files dropped on the page arrive via `droppedFiles`;
 * `dropKey` changes on every drop so the forms start fresh with them.
 */
export function UploadSheet({
  open,
  onOpenChange,
  categories,
  folderId,
  droppedFiles,
  dropKey,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  categories?: Category[]
  folderId?: string
  droppedFiles: File[]
  dropKey: number
}) {
  const defaultTab = droppedFiles.length > 1 ? "bulk" : "single"
  const limits = useUploadLimits()

  // One controller per open sheet: closing the sheet (or leaving the
  // page) cancels any upload still in flight.
  const abortRef = useRef<AbortController | null>(null)
  const getSignal = useCallback(() => {
    if (!abortRef.current || abortRef.current.signal.aborted) {
      abortRef.current = new AbortController()
    }
    return abortRef.current.signal
  }, [])

  useEffect(() => {
    if (!open) return
    return () => {
      abortRef.current?.abort()
      abortRef.current = null
    }
  }, [open])

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        aria-describedby={undefined}
        className="flex w-full flex-col gap-0 p-0 sm:max-w-xl"
      >
        <SheetHeader className="border-b border-border px-6 py-5">
          <SheetTitle className="font-display">Upload documents</SheetTitle>
          {folderId && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <FolderOpen className="h-3.5 w-3.5" />
              Files go into the folder you're viewing
            </p>
          )}
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <Tabs key={dropKey} defaultValue={defaultTab}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="single">One file</TabsTrigger>
              <TabsTrigger value="bulk">Multiple files</TabsTrigger>
            </TabsList>

            <TabsContent value="single">
              <SingleUploadForm
                categories={categories}
                folderId={folderId}
                initialFile={
                  droppedFiles.length === 1 ? droppedFiles[0] : null
                }
                limits={limits}
                getSignal={getSignal}
                onDone={() => onOpenChange(false)}
              />
            </TabsContent>

            <TabsContent value="bulk">
              <BulkUploadCard
                embedded
                categories={categories}
                folderId={folderId}
                initialFiles={droppedFiles.length > 1 ? droppedFiles : []}
                limits={limits}
                getSignal={getSignal}
              />
            </TabsContent>
          </Tabs>
        </div>
      </SheetContent>
    </Sheet>
  )
}

function SingleUploadForm({
  categories,
  folderId,
  initialFile,
  limits,
  getSignal,
  onDone,
}: {
  categories?: Category[]
  folderId?: string
  initialFile: File | null
  limits: UploadLimits
  getSignal: () => AbortSignal
  onDone: () => void
}) {
  const [file, setFile] = useState<File | null>(initialFile)
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const uploadDoc = useUploadDocument((p) => setProgress(p))

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: initialFile ? titleFromName(initialFile.name) : "",
    },
  })

  const pickFile = (f: File | null) => {
    if (!f) return

    if (isLegacyPpt(f)) {
      toast.error(
        "Old PowerPoint (.ppt) files can't be uploaded. Please save it as .pptx or PDF.",
      )
      return
    }

    if (f.size > limits.maxBytes) {
      toast.error(`File exceeds ${limits.maxMb} MB`)
      return
    }

    setFile(f)
    setValue("title", titleFromName(f.name))
  }

  const onUpload = (values: FormValues) => {
    if (!file) {
      toast.error("Choose a file to upload")
      return
    }

    setProgress(0)

    uploadDoc.mutate(
      { ...values, folderId, file, signal: getSignal() },
      {
        onSuccess: () => {
          reset({ title: "" })
          setFile(null)
          setProgress(null)
          onDone()
        },
        onError: () => setProgress(null),
      },
    )
  }

  return (
    <form onSubmit={handleSubmit(onUpload)} className="space-y-4">
      {/* DROPZONE */}
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setDragging(false)
          pickFile(e.dataTransfer.files?.[0] ?? null)
        }}
        onClick={() => fileInput.current?.click()}
        role="button"
        tabIndex={0}
        aria-label={
          file
            ? `Selected file ${file.name}. Press Enter to choose a different file`
            : "Choose a file to upload, or drag and drop it here"
        }
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            fileInput.current?.click()
          }
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          dragging
            ? "border-primary bg-primary/5"
            : "border-border hover:border-primary/40 hover:bg-muted/40",
        )}
      >
        <input
          ref={fileInput}
          type="file"
          className="hidden"
          accept={UPLOAD_ACCEPT}
          onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
        />

        {file ? (
          <div className="flex max-w-full items-center gap-3">
            <FileTypeIcon type="OTHER" className="h-10 w-10 shrink-0" />
            <div className="min-w-0 text-left">
              <p className="truncate text-sm font-medium">{file.name}</p>
              <p className="text-xs text-muted-foreground">
                {formatBytes(file.size)}
              </p>
            </div>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8 shrink-0"
              aria-label="Remove selected file"
              onClick={(e) => {
                e.stopPropagation()
                setFile(null)
              }}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <>
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <UploadCloud className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium">
              Drag &amp; drop a file, or click to browse
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              PDF, DOCX, PPT, XLSX, images, video, ZIP · max {limits.maxMb} MB
            </p>
          </>
        )}
      </div>

      {/* DETAILS */}
      <div className="space-y-1.5">
        <Label htmlFor="upload-title">Title</Label>
        <Input
          id="upload-title"
          placeholder="Document title"
          {...register("title")}
        />
        {errors.title && (
          <p className="text-xs text-destructive">{errors.title.message}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="upload-category">Category</Label>
        <Select onValueChange={(v) => setValue("categoryId", v)}>
          <SelectTrigger id="upload-category">
            <SelectValue placeholder="Select category" />
          </SelectTrigger>
          <SelectContent>
            {categories?.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="upload-keywords">Keywords (optional)</Label>
        <Input
          id="upload-keywords"
          placeholder="e.g. waterproofing, XLPE, C450"
          {...register("keyword")}
        />
        <p className="text-xs text-muted-foreground">
          Separate multiple keywords with commas. Searching any of them finds
          this document.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="upload-description">Description (optional)</Label>
        <Textarea
          id="upload-description"
          rows={3}
          placeholder="Short description…"
          {...register("description")}
        />
      </div>

      {progress !== null && (
        <div className="space-y-1">
          <Progress value={progress} />
          <p className="text-xs text-muted-foreground">
            Uploading… {progress}%
          </p>
        </div>
      )}

      <Button
        type="submit"
        className="w-full"
        disabled={uploadDoc.isPending}
      >
        {uploadDoc.isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <UploadCloud className="h-4 w-4" />
        )}
        Upload
      </Button>
    </form>
  )
}

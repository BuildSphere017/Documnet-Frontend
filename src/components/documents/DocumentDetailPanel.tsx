import {
  Download,
  Eye,
  FolderInput,
  History,
  Link2,
  Pin,
  PinOff,
  RefreshCw,
  Sparkles,
  Star,
  Tag,
  Trash2,
} from "lucide-react"

import { FileTypeIcon } from "@/components/common/FileTypeIcon"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { cn, formatBytes, formatDate } from "@/lib/utils"
import type { DocumentItem } from "@/types"

import { DocumentStatusBadge } from "./DocumentStatusBadge"
import type { DocumentActions } from "./documentActions"
import {
  docKindLabel,
  formatAmount,
  formatDocDate,
  hasKeyFields,
} from "./keyFields"

/**
 * Side panel with everything about one document: preview, details,
 * tags, status and every action the current user is allowed to take.
 */
export function DocumentDetailPanel({
  doc,
  onClose,
  actions,
  isFavorite,
  folderName,
  retrying,
}: {
  doc: DocumentItem | null
  onClose: () => void
  actions: DocumentActions
  isFavorite: boolean
  folderName?: string
  retrying?: boolean
}) {
  return (
    <Sheet open={!!doc} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="right"
        aria-describedby={undefined}
        className="flex w-full flex-col gap-0 p-0 sm:max-w-md"
      >
        {doc && (
          <DetailBody
            doc={doc}
            actions={actions}
            isFavorite={isFavorite}
            folderName={folderName}
            retrying={retrying}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

function DetailBody({
  doc,
  actions,
  isFavorite,
  folderName,
  retrying,
}: {
  doc: DocumentItem
  actions: DocumentActions
  isFavorite: boolean
  folderName?: string
  retrying?: boolean
}) {
  const keywords = (doc.keyword ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean)

  const details: [string, React.ReactNode][] = [
    [
      "Category",
      doc.category ? (
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-full"
            style={{ background: doc.category.color ?? undefined }}
          />
          {doc.category.name}
        </span>
      ) : (
        "Uncategorised"
      ),
    ],
    ["Folder", doc.folderId ? folderName ?? "…" : "Not in a folder"],
    ["Type", `${doc.fileType} · ${formatBytes(doc.size)}`],
    ["Version", `v${doc.version}`],
    ["Uploaded by", doc.uploadedBy?.fullName ?? "—"],
    ["Added", formatDate(doc.createdAt)],
    ["Updated", formatDate(doc.updatedAt)],
  ]

  if (doc.viewCount !== undefined || doc.downloadCount !== undefined) {
    details.push([
      "Activity",
      `${doc.viewCount ?? 0} views · ${doc.downloadCount ?? 0} downloads`,
    ])
  }

  return (
    <>
      {/* HEADER */}
      <div className="border-b border-border px-6 pb-5 pt-6">
        <div className="flex items-start gap-3 pr-8">
          <FileTypeIcon type={doc.fileType} className="h-11 w-11 shrink-0" />
          <div className="min-w-0">
            <SheetTitle className="break-words font-display text-base leading-snug">
              {doc.isPinned && (
                <Pin
                  className="mr-1 inline h-3.5 w-3.5 text-flame"
                  aria-label="Pinned"
                />
              )}
              {doc.title}
            </SheetTitle>
            <p className="mt-0.5 break-all text-xs text-muted-foreground">
              {doc.fileName}
            </p>
            <DocumentStatusBadge
              className="mt-2"
              status={doc.status}
              onRetry={
                actions.onReprocess
                  ? () => actions.onReprocess?.(doc)
                  : undefined
              }
              retrying={retrying}
            />
          </div>
        </div>

        {/* PRIMARY ACTIONS */}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button onClick={() => actions.onPreview(doc)}>
            <Eye className="h-4 w-4" /> Preview
          </Button>
          <Button variant="outline" onClick={() => actions.onDownload(doc)}>
            <Download className="h-4 w-4" /> Download
          </Button>
          <Button
            variant="outline"
            onClick={() => actions.onAskAi(doc)}
            className="col-span-2"
          >
            <Sparkles className="h-4 w-4 text-flame" /> Ask AI about this
            document
          </Button>
          {actions.onShare && (
            <Button
              variant="outline"
              onClick={() => actions.onShare?.(doc)}
              className="col-span-2"
            >
              <Link2 className="h-4 w-4" /> Share link…
            </Button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
        {/* THUMBNAIL */}
        {doc.thumbnailUrl && (
          <button
            type="button"
            onClick={() => actions.onPreview(doc)}
            className="block w-full overflow-hidden rounded-lg border border-border"
            aria-label={`Preview ${doc.title}`}
          >
            <img
              src={doc.thumbnailUrl}
              alt=""
              className="max-h-56 w-full object-cover object-top"
            />
          </button>
        )}

        {doc.description && (
          <section>
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Description
            </h3>
            <p className="whitespace-pre-line text-sm">{doc.description}</p>
          </section>
        )}

        {/* KEY DETAILS (extracted by AI) */}
        <KeyDetails doc={doc} />

        {/* DETAILS */}
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Details
          </h3>
          <dl className="divide-y divide-border rounded-lg border border-border text-sm">
            {details.map(([label, value]) => (
              <div
                key={label}
                className="flex items-start justify-between gap-4 px-3 py-2"
              >
                <dt className="shrink-0 text-muted-foreground">{label}</dt>
                <dd className="min-w-0 text-right">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* TAGS + KEYWORDS */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Tags &amp; keywords
            </h3>
            {actions.onEditTags && (
              <Button
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs"
                onClick={() => actions.onEditTags?.(doc)}
              >
                <Tag className="h-3.5 w-3.5" /> Edit tags
              </Button>
            )}
          </div>

          {doc.tags?.length || keywords.length ? (
            <div className="flex flex-wrap gap-1.5">
              {doc.tags?.map((t) => (
                <span
                  key={`tag-${t}`}
                  className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
                >
                  #{t}
                </span>
              ))}
              {keywords.map((k) => (
                <span
                  key={`kw-${k}`}
                  className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground"
                >
                  {k}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No tags yet.</p>
          )}
        </section>
      </div>

      {/* SECONDARY ACTIONS */}
      <div className="flex flex-wrap gap-1.5 border-t border-border px-6 py-4">
        <PanelAction
          onClick={() => actions.onToggleFavorite(doc)}
          icon={
            <Star
              className={cn("h-4 w-4", isFavorite && "fill-flame text-flame")}
            />
          }
          label={isFavorite ? "Unfavorite" : "Favorite"}
        />
        {actions.onTogglePin && (
          <PanelAction
            onClick={() => actions.onTogglePin?.(doc)}
            icon={
              doc.isPinned ? (
                <PinOff className="h-4 w-4" />
              ) : (
                <Pin className="h-4 w-4" />
              )
            }
            label={doc.isPinned ? "Unpin" : "Pin"}
          />
        )}
        {actions.onVersions && (
          <PanelAction
            onClick={() => actions.onVersions?.(doc)}
            icon={<History className="h-4 w-4" />}
            label="Versions"
          />
        )}
        {actions.onMove && (
          <PanelAction
            onClick={() => actions.onMove?.(doc)}
            icon={<FolderInput className="h-4 w-4" />}
            label="Move"
          />
        )}
        {actions.onReprocess && (
          <PanelAction
            onClick={() => actions.onReprocess?.(doc)}
            icon={
              <RefreshCw
                className={cn("h-4 w-4", retrying && "animate-spin")}
              />
            }
            label="Re-process"
            disabled={retrying}
          />
        )}
        {actions.onDelete && (
          <PanelAction
            onClick={() => actions.onDelete?.(doc)}
            icon={<Trash2 className="h-4 w-4" />}
            label="Delete"
            destructive
          />
        )}
      </div>
    </>
  )
}

/** Party / reference / date / amount / products found in the document. */
function KeyDetails({ doc }: { doc: DocumentItem }) {
  if (!hasKeyFields(doc)) return null

  const products = doc.fields?.productNames ?? []

  const rows: [string, string][] = []
  const kind = doc.docKind !== "OTHER" ? docKindLabel(doc.docKind) : null
  const date = formatDocDate(doc.documentDate)
  const amount = formatAmount(doc.amount, doc.currency)

  if (kind) rows.push(["Kind", kind])
  if (doc.partyName) rows.push(["Party", doc.partyName])
  if (doc.referenceNumber) rows.push(["Reference no.", doc.referenceNumber])
  if (date) rows.push(["Document date", date])
  if (amount) rows.push(["Amount", amount])

  return (
    <section aria-labelledby="key-details-heading">
      <h3
        id="key-details-heading"
        className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
      >
        <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        Key details
      </h3>

      {rows.length > 0 && (
        <dl className="divide-y divide-border rounded-lg border border-primary/20 bg-primary/5 text-sm">
          {rows.map(([label, value]) => (
            <div
              key={label}
              className="flex items-start justify-between gap-4 px-3 py-2"
            >
              <dt className="shrink-0 text-muted-foreground">{label}</dt>
              <dd className="min-w-0 break-words text-right font-medium">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {products.length > 0 && (
        <div className="mt-2">
          <p className="mb-1.5 text-xs text-muted-foreground">Products</p>
          <div className="flex flex-wrap gap-1.5">
            {products.map((p) => (
              <span
                key={p}
                className="rounded-full border border-border bg-muted/40 px-2 py-0.5 text-xs"
              >
                {p}
              </span>
            ))}
          </div>
        </div>
      )}

      <p className="mt-1.5 text-[11px] text-muted-foreground">
        Found automatically by AI — check the document before relying on it.
      </p>
    </section>
  )
}

function PanelAction({
  onClick,
  icon,
  label,
  destructive,
  disabled,
}: {
  onClick: () => void
  icon: React.ReactNode
  label: string
  destructive?: boolean
  disabled?: boolean
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "h-8 gap-1.5 px-2.5 text-xs",
        destructive &&
          "ml-auto text-destructive hover:bg-destructive/10 hover:text-destructive",
      )}
    >
      {icon}
      {label}
    </Button>
  )
}

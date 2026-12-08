import {
  Download,
  Eye,
  FolderInput,
  History,
  Link2,
  MoreHorizontal,
  Pin,
  PinOff,
  RefreshCw,
  Sparkles,
  Star,
  Tag,
  Trash2,
} from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import type { DocumentItem } from "@/types"

import type { DocumentActions } from "./documentActions"

/** The ⋯ menu holding every secondary action for one document. */
export function DocumentActionsMenu({
  doc,
  actions,
  isFavorite,
  className,
}: {
  doc: DocumentItem
  actions: DocumentActions
  isFavorite: boolean
  className?: string
}) {
  const hasAdmin =
    actions.onTogglePin ||
    actions.onEditTags ||
    actions.onReprocess ||
    actions.onVersions ||
    actions.onMove

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`More actions for ${doc.title}`}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        className={cn(
          "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-muted data-[state=open]:text-foreground",
          className,
        )}
      >
        <MoreHorizontal className="h-4 w-4" />
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-52"
        onClick={(e) => e.stopPropagation()}
      >
        <DropdownMenuItem onSelect={() => actions.onPreview(doc)}>
          <Eye /> Preview
        </DropdownMenuItem>

        <DropdownMenuItem onSelect={() => actions.onDownload(doc)}>
          <Download /> Download
        </DropdownMenuItem>

        <DropdownMenuItem onSelect={() => actions.onToggleFavorite(doc)}>
          <Star className={cn(isFavorite && "fill-flame text-flame")} />
          {isFavorite ? "Remove from favorites" : "Add to favorites"}
        </DropdownMenuItem>

        <DropdownMenuItem onSelect={() => actions.onAskAi(doc)}>
          <Sparkles /> Ask AI about this
        </DropdownMenuItem>

        {actions.onShare && (
          <DropdownMenuItem onSelect={() => actions.onShare?.(doc)}>
            <Link2 /> Share link…
          </DropdownMenuItem>
        )}

        {hasAdmin && <DropdownMenuSeparator />}

        {actions.onTogglePin && (
          <DropdownMenuItem onSelect={() => actions.onTogglePin?.(doc)}>
            {doc.isPinned ? <PinOff /> : <Pin />}
            {doc.isPinned ? "Unpin" : "Pin to top"}
          </DropdownMenuItem>
        )}

        {actions.onEditTags && (
          <DropdownMenuItem onSelect={() => actions.onEditTags?.(doc)}>
            <Tag /> Edit tags
          </DropdownMenuItem>
        )}

        {actions.onVersions && (
          <DropdownMenuItem onSelect={() => actions.onVersions?.(doc)}>
            <History /> Version history
          </DropdownMenuItem>
        )}

        {actions.onMove && (
          <DropdownMenuItem onSelect={() => actions.onMove?.(doc)}>
            <FolderInput /> Move to folder
          </DropdownMenuItem>
        )}

        {actions.onReprocess && (
          <DropdownMenuItem onSelect={() => actions.onReprocess?.(doc)}>
            <RefreshCw /> Re-process for AI
          </DropdownMenuItem>
        )}

        {actions.onDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => actions.onDelete?.(doc)}
              className="text-destructive focus:bg-destructive/10 focus:text-destructive"
            >
              <Trash2 /> Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

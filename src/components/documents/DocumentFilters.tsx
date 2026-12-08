import { forwardRef } from "react"
import {
  LayoutGrid,
  List,
  Loader2,
  Pin,
  Search as SearchIcon,
  Sparkles,
  X,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import type { Category, DocKind } from "@/types"
import type { Tag } from "@/services/tag.service"

import type {
  DocumentFileKindFilter,
  DocumentStatusFilter,
  DocumentView,
} from "./documentActions"
import { DOC_KIND_OPTIONS } from "./keyFields"

const FILE_TYPES: { value: DocumentFileKindFilter; label: string }[] = [
  { value: "all", label: "All types" },
  { value: "PDF", label: "PDF" },
  { value: "DOCX", label: "Word" },
  { value: "XLSX", label: "Excel" },
  { value: "PPT", label: "PowerPoint" },
  { value: "IMAGE", label: "Images" },
  { value: "VIDEO", label: "Video" },
  { value: "ZIP", label: "ZIP" },
  { value: "OTHER", label: "Other" },
]

const STATUSES: { value: DocumentStatusFilter; label: string }[] = [
  { value: "all", label: "Any status" },
  { value: "READY", label: "Ready" },
  { value: "PROCESSING", label: "Processing" },
  { value: "FAILED", label: "Failed" },
]

interface DocumentFiltersProps {
  search: string
  onSearchChange: (v: string) => void
  aiMode: boolean
  onAiModeChange: (v: boolean) => void
  onAiSearch: () => void
  aiPending: boolean

  categories?: Category[]
  category: string
  onCategoryChange: (v: string) => void
  tags?: Tag[]
  tag: string
  onTagChange: (v: string) => void
  fileType: DocumentFileKindFilter
  onFileTypeChange: (v: DocumentFileKindFilter) => void
  status: DocumentStatusFilter
  onStatusChange: (v: DocumentStatusFilter) => void
  /** Document kind from AI key fields (PO, invoice, TDS…). */
  docKind: DocKind | "all"
  onDocKindChange: (v: DocKind | "all") => void
  pinnedOnly: boolean
  onPinnedOnlyChange: (v: boolean) => void
  onClearFilters: () => void

  view: DocumentView
  onViewChange: (v: DocumentView) => void
}

/**
 * Search box (keyword or AI), filters and the grid/list toggle.
 * The forwarded ref points at the search input so "/" can focus it.
 */
export const DocumentFilters = forwardRef<
  HTMLInputElement,
  DocumentFiltersProps
>(function DocumentFilters(
  {
    search,
    onSearchChange,
    aiMode,
    onAiModeChange,
    onAiSearch,
    aiPending,
    categories,
    category,
    onCategoryChange,
    tags,
    tag,
    onTagChange,
    fileType,
    onFileTypeChange,
    status,
    onStatusChange,
    docKind,
    onDocKindChange,
    pinnedOnly,
    onPinnedOnlyChange,
    onClearFilters,
    view,
    onViewChange,
  },
  ref,
) {
  const filtersActive =
    category !== "all" ||
    tag !== "all" ||
    fileType !== "all" ||
    status !== "all" ||
    docKind !== "all" ||
    pinnedOnly

  return (
    <div className="mb-5 space-y-3">
      {/* SEARCH */}
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          {aiMode ? (
            <Sparkles className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-flame" />
          ) : (
            <SearchIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          )}

          <Input
            ref={ref}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (aiMode && e.key === "Enter" && !aiPending) onAiSearch()
              if (e.key === "Escape" && search) onSearchChange("")
            }}
            placeholder={
              aiMode
                ? "Ask in plain language, e.g. “waterproofing datasheet”…"
                : "Search by title, keyword or file name…"
            }
            aria-label={aiMode ? "Ask AI" : "Search documents"}
            className="h-11 pl-10 pr-16 text-[15px]"
          />

          {!aiMode && !search && (
            <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:block">
              /
            </kbd>
          )}

          {search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {aiMode && (
          <Button
            className="h-11"
            onClick={onAiSearch}
            disabled={aiPending || !search.trim()}
          >
            {aiPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Ask AI
          </Button>
        )}
      </div>

      {/* FILTERS + VIEW */}
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="radiogroup"
          aria-label="Search mode"
          className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5"
        >
          {[
            { v: false, label: "Keyword", icon: SearchIcon },
            { v: true, label: "AI search", icon: Sparkles },
          ].map(({ v, label, icon: Icon }) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={aiMode === v}
              onClick={() => onAiModeChange(v)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                aiMode === v
                  ? "bg-background text-foreground shadow-soft"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {!aiMode && (
          <>
            <FilterSelect
              label="Category"
              value={category}
              onChange={onCategoryChange}
              options={[
                { value: "all", label: "All categories" },
                ...(categories ?? []).map((c) => ({
                  value: c.id,
                  label: c.name,
                })),
              ]}
            />

            {/* Only shown once at least one tag exists. A tag removed
                since the URL was shared still shows as selected. */}
            {((tags?.length ?? 0) > 0 || tag !== "all") && (
              <FilterSelect
                label="Tag"
                value={tag}
                onChange={onTagChange}
                options={[
                  { value: "all", label: "All tags" },
                  ...(tags ?? []).map((t) => ({
                    value: t.id,
                    label: t.name,
                  })),
                  ...(tag !== "all" && !tags?.some((t) => t.id === tag)
                    ? [{ value: tag, label: "Unknown tag" }]
                    : []),
                ]}
              />
            )}

            <FilterSelect
              label="File type"
              value={fileType}
              onChange={(v) => onFileTypeChange(v as DocumentFileKindFilter)}
              options={FILE_TYPES}
            />

            <FilterSelect
              label="Status"
              value={status}
              onChange={(v) => onStatusChange(v as DocumentStatusFilter)}
              options={STATUSES}
            />

            <FilterSelect
              label="Document kind"
              value={docKind}
              onChange={(v) => onDocKindChange(v as DocKind | "all")}
              options={[
                { value: "all", label: "Any kind" },
                ...DOC_KIND_OPTIONS,
              ]}
            />

            <button
              type="button"
              aria-pressed={pinnedOnly}
              onClick={() => onPinnedOnlyChange(!pinnedOnly)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors",
                pinnedOnly
                  ? "border-primary/50 bg-primary/5 text-primary"
                  : "border-input text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Pin className="h-3.5 w-3.5" />
              Pinned
            </button>

            {filtersActive && (
              <Button
                size="sm"
                variant="ghost"
                className="h-8 px-2 text-xs text-muted-foreground"
                onClick={onClearFilters}
              >
                <X className="h-3.5 w-3.5" /> Clear filters
              </Button>
            )}

            <div
              role="radiogroup"
              aria-label="Layout"
              className="ml-auto inline-flex rounded-lg border border-border bg-muted/50 p-0.5"
            >
              {(
                [
                  { v: "grid", label: "Grid view", icon: LayoutGrid },
                  { v: "list", label: "List view", icon: List },
                ] as const
              ).map(({ v, label, icon: Icon }) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={view === v}
                  aria-label={label}
                  title={label}
                  onClick={() => onViewChange(v)}
                  className={cn(
                    "inline-flex h-7 w-8 items-center justify-center rounded-md transition-colors",
                    view === v
                      ? "bg-background text-foreground shadow-soft"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
})

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
}) {
  const active = value !== "all"

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        aria-label={label}
        className={cn(
          "h-8 w-auto min-w-[7.5rem] max-w-[14rem] gap-1.5 rounded-full px-3 text-xs",
          active && "border-primary/50 bg-primary/5 text-primary",
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

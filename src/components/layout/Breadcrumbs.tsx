import { Link, useLocation, useSearchParams } from "react-router-dom"
import { ChevronRight } from "lucide-react"
import { useQuery } from "@tanstack/react-query"

import { navGroups, navItems } from "@/config/nav"
import { folderService } from "@/services/folder.service"

type Crumb = { label: string; to?: string }

interface TrailItem {
  id: string
  name: string
}

/** Parse the FoldersPage `?path=` trail ([{id,name}, …] as JSON). */
function parseTrail(raw: string | null): TrailItem[] {
  if (!raw) return []
  try {
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return []
    return value.filter(
      (item): item is TrailItem =>
        typeof item?.id === "string" && typeof item?.name === "string",
    )
  } catch {
    return []
  }
}

const MAX_DEPTH = 10

/**
 * Resolve a folder and its ancestors (root first) by walking parentId.
 * Each folder lookup is cached, so revisiting a folder costs nothing.
 */
function useFolderChain(folderId: string | undefined) {
  return useQuery({
    queryKey: ["folder-chain", folderId],
    enabled: !!folderId,
    staleTime: 5 * 60 * 1000,
    retry: false,
    queryFn: async () => {
      const chain: TrailItem[] = []
      let id: string | null | undefined = folderId
      const seen = new Set<string>()

      while (id && !seen.has(id) && chain.length < MAX_DEPTH) {
        seen.add(id)
        const folder = await folderService.getById(id)
        chain.unshift({ id: folder.id, name: folder.name })
        id = folder.parentId
      }

      return chain
    },
  })
}

/**
 * Route-derived breadcrumbs: "Section › Page", extended with the folder
 * path when browsing inside a folder (Documents › Parent › Child).
 */
export function Breadcrumbs() {
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()

  const item =
    navItems.find((i) => i.to === pathname) ??
    navItems.find((i) => i.to !== "/" && pathname.startsWith(`${i.to}/`))

  const docFolderId =
    pathname === "/documents"
      ? searchParams.get("folderId") || undefined
      : undefined

  const { data: folderChain } = useFolderChain(docFolderId)

  const crumbs: Crumb[] = []

  if (!item) {
    crumbs.push({ label: "Dashboard", to: "/" }, { label: "Not found" })
  } else {
    const group = navGroups.find((g) => g.id === item.group)
    if (item.group !== "workspace" && group?.label) {
      crumbs.push({ label: group.label })
    }

    if (pathname === "/folders") {
      const trail = parseTrail(searchParams.get("path"))
      crumbs.push({ label: item.label, to: "/folders" })
      trail.forEach((f, i) => {
        crumbs.push({
          label: f.name,
          to: `/folders?${new URLSearchParams({
            path: JSON.stringify(trail.slice(0, i + 1)),
          })}`,
        })
      })
    } else if (docFolderId) {
      crumbs.push({ label: item.label, to: "/documents" })
      if (folderChain?.length) {
        folderChain.forEach((f) =>
          crumbs.push({ label: f.name, to: `/documents?folderId=${f.id}` }),
        )
      } else {
        crumbs.push({ label: "…" })
      }
    } else {
      crumbs.push({ label: item.label })
    }
  }

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1
          return (
            <li
              key={`${c.label}-${i}`}
              className="flex min-w-0 items-center gap-1.5"
            >
              {i > 0 && (
                <ChevronRight
                  className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70"
                  aria-hidden="true"
                />
              )}
              {last ? (
                <span
                  aria-current="page"
                  title={c.label}
                  className="max-w-[16rem] truncate font-semibold text-foreground"
                >
                  {c.label}
                </span>
              ) : c.to ? (
                <Link
                  to={c.to}
                  title={c.label}
                  className="max-w-[10rem] truncate text-muted-foreground hover:text-foreground"
                >
                  {c.label}
                </Link>
              ) : (
                <span
                  title={c.label}
                  className="max-w-[10rem] truncate text-muted-foreground"
                >
                  {c.label}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

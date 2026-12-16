import { useQuery } from "@tanstack/react-query"

import { folderService } from "@/services/folder.service"

export interface FolderTrailItem {
  id: string
  name: string
}

const MAX_DEPTH = 10

/**
 * Resolve a folder and its ancestors (root first) by walking parentId.
 * Cached under ["folder-chain", id]; folder rename / delete invalidate it.
 */
export function useFolderChain(folderId: string | null | undefined) {
  return useQuery({
    queryKey: ["folder-chain", folderId ?? undefined],
    enabled: !!folderId,
    staleTime: 5 * 60 * 1000,
    retry: false,
    queryFn: async () => {
      const chain: FolderTrailItem[] = []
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
 * Show current folder names for a trail stored in the URL (?path=…),
 * which may hold names from before a rename. Falls back to the URL's
 * names while the fresh ones load (or if they can't be loaded).
 */
export function withFreshNames<T extends FolderTrailItem>(
  trail: T[],
  chain: FolderTrailItem[] | undefined,
): T[] {
  if (!chain?.length) return trail
  const names = new Map(chain.map((f) => [f.id, f.name]))
  return trail.map((item) => {
    const name = names.get(item.id)
    return name && name !== item.name ? { ...item, name } : item
  })
}

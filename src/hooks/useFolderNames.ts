import { useMemo } from "react"
import { useQueries } from "@tanstack/react-query"

import { folderService } from "@/services/folder.service"

/**
 * Resolve folder names for a set of folder IDs (e.g. the documents on
 * the current page). Each folder is fetched once and cached for a while,
 * so paging through documents doesn't refetch the same folders.
 */
export function useFolderNames(
  folderIds: (string | null | undefined)[],
): Map<string, string> {
  const ids = useMemo(
    () =>
      Array.from(
        new Set(folderIds.filter((id): id is string => !!id)),
      ).sort(),
    [folderIds],
  )

  const results = useQueries({
    queries: ids.map((id) => ({
      queryKey: ["folder-name", id],
      queryFn: async () => (await folderService.getById(id)).name,
      staleTime: 5 * 60 * 1000,
      retry: false,
    })),
  })

  const names = results.map((r) => r.data)

  return useMemo(() => {
    const map = new Map<string, string>()
    ids.forEach((id, i) => {
      const name = names[i]
      if (name) map.set(id, name)
    })
    return map
    // `names` is a fresh array every render; key on its contents instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, names.join("\u0000")])
}

import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"

import { resolveUploadLimits, type UploadLimits } from "@/config/upload"
import { settingsService } from "@/services/settings.service"

/**
 * Upload limits from the API (/settings/system), so the UI matches the
 * server's MAX_FILE_SIZE_MB. Uses the built-in defaults until (or if
 * never) the server answers.
 */
export function useUploadLimits(enabled = true): UploadLimits {
  const { data } = useQuery({
    queryKey: ["system"],
    queryFn: settingsService.system,
    staleTime: 10 * 60 * 1000,
    retry: false,
    enabled,
  })

  return useMemo(() => resolveUploadLimits(data), [data])
}

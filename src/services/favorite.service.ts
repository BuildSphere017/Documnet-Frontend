import { api } from "@/lib/api"
import type { DocumentItem } from "@/types"

export const favoriteService = {
  async toggle(id: string): Promise<{ favorited: boolean }> {
    const { data } = await api.post(`/documents/${id}/favorite`)
    return data
  },
  async list(): Promise<DocumentItem[]> {
    const { data } = await api.get<DocumentItem[]>("/documents/favorites/list")
    return data
  },
}

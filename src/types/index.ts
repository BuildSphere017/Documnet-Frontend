export type Role = "ADMIN" | "MANAGER" | "SALES"

export interface User {
  id: string
  fullName: string
  username: string
  email?: string | null
  role: Role
  department?: string | null
  /** Admin-managed department record, when the API includes it */
  dept?: { id: string; name: string; color?: string | null } | null
  status: "ACTIVE" | "DISABLED"
  avatarUrl?: string | null
  storageUsed?: number
  lastLoginAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface Category {
  id: string
  name: string
  slug: string
  color?: string | null
  icon?: string | null
  archived: boolean
  documentCount?: number
  createdAt: string
  updatedAt: string
}

export interface Folder {
  id: string
  name: string
  parentId?: string | null
  createdById: string
  createdAt: string
  updatedAt: string
  childCount?: number
  documentCount?: number
}

export type DocumentStatus = "PROCESSING" | "READY" | "FAILED"
export type FileKind = "PDF" | "DOCX" | "PPT" | "XLSX" | "IMAGE" | "VIDEO" | "ZIP" | "OTHER"

export interface DocumentItem {
  id: string
  title: string
  description?: string | null
  keyword?: string | null
  fileName: string
  mimeType: string
  fileType: FileKind
  size: number
  thumbnailUrl?: string | null
  categoryId?: string | null
  folderId?: string | null
  category?: Category | null
  version: number
  status: DocumentStatus
  summary?: string | null
  tags?: string[]
  isPinned?: boolean
  isFavorite?: boolean
  downloadCount?: number
  viewCount?: number
  uploadedById: string
  uploadedBy?: Pick<User, "id" | "fullName">
  createdAt: string
  updatedAt: string

  /* Structured key fields extracted by AI (null when unknown). */
  docKind?: DocKind | null
  partyName?: string | null
  referenceNumber?: string | null
  /** YYYY-MM-DD */
  documentDate?: string | null
  amount?: number | null
  currency?: string | null
  fields?: DocumentKeyFields | null
}

export type DocKind =
  | "PO"
  | "INVOICE"
  | "TDS"
  | "APPROVAL"
  | "QUOTATION"
  | "LETTER"
  | "OTHER"

/** Full key-field record stored with a document. */
export interface DocumentKeyFields {
  docKind: DocKind | null
  partyName: string | null
  referenceNumber: string | null
  documentDate: string | null
  amount: number | null
  currency: string | null
  productNames: string[]
  summary: string | null
}

export type ActivityAction =
  | "UPLOAD" | "DOWNLOAD" | "VIEW" | "SHARE" | "DELETE"
  | "LOGIN" | "AI_SEARCH" | "LINK_VIEW" | "EXPORT"

export interface ActivityLog {
  id: string
  action: ActivityAction
  actorName: string
  targetTitle?: string | null
  meta?: Record<string, unknown>
  createdAt: string
}

export interface NotificationItem {
  id: string
  title: string
  body?: string | null
  type: string
  read: boolean
  link?: string | null
  createdAt: string
}

export interface DashboardOverview {
  stats: {
    storageUsed: number
    storageLimit: number
    totalDocuments: number
    totalCategories: number
    totalUsers: number
    uploadsToday: number
    downloadsToday: number
    aiSearchesToday: number
    activeUsersToday?: number
  }
  categoryDistribution: { name: string; value: number; color: string }[]
  storageTrend: { date: string; bytes: number }[]
  recentUploads: DocumentItem[]
  mostViewed: DocumentItem[]
  /** Not returned by the current API */
  mostDownloaded?: DocumentItem[]
  recentActivity: ActivityLog[]
  provider?: string
}

export interface AuthResponse {
  /** Only present when the backend runs with AUTH_RETURN_TOKEN=true. */
  accessToken?: string
  user: User
}

export interface Paginated<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

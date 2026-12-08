import { Link } from "react-router-dom"
import { Upload, FolderPlus, Sparkles, Download, Folder, type LucideIcon } from "lucide-react"

import { useAuth } from "@/context/AuthContext"
import { useCanUpload } from "./useCanUpload"

interface Action {
  label: string
  to: string
  icon: LucideIcon
  primary?: boolean
}

export function QuickActions() {
  const { hasRole } = useAuth()
  const canUpload = useCanUpload()
  const canManage = hasRole("ADMIN", "MANAGER")

  const actions: Action[] = [
    ...(canUpload ? [{ label: "Upload document", to: "/documents?upload=1", icon: Upload, primary: true }] : []),
    { label: "Browse folders", to: "/folders", icon: Folder },
    { label: "Ask AI", to: "/ai-search", icon: Sparkles },
    ...(canManage
      ? [
          { label: "New category", to: "/categories", icon: FolderPlus },
          { label: "Export", to: "/export", icon: Download },
        ]
      : []),
  ]

  return (
    <nav aria-label="Quick actions" className="flex flex-wrap gap-2">
      {actions.map((a) => (
        <Link
          key={a.label}
          to={a.to}
          className={
            a.primary
              ? "inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 dark:text-white"
              : "inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          }
        >
          <a.icon className={a.primary ? "h-4 w-4" : "h-4 w-4 text-muted-foreground"} aria-hidden="true" />
          {a.label}
        </Link>
      ))}
    </nav>
  )
}

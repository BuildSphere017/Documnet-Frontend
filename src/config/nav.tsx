import {
  LayoutDashboard,
  FileText,
  Folder,
  FolderTree,
  Users,
  UserCog,
  Activity,
  BarChart3,
  Sparkles,
  Bell,
  Settings,
  Star,
  Download,
  Building2,
  type LucideIcon,
} from "lucide-react"

import type { Role } from "@/types"

export type NavGroup = "workspace" | "manage" | "insights" | "system"

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  roles?: Role[]
  group: NavGroup
}

/** Sidebar sections in display order. "system" has no heading and sits at the bottom. */
export const navGroups: { id: NavGroup; label: string }[] = [
  { id: "workspace", label: "Workspace" },
  { id: "manage", label: "Manage" },
  { id: "insights", label: "Insights" },
  { id: "system", label: "" },
]

export const navItems: NavItem[] = [
  // Workspace
  { label: "Dashboard", to: "/", icon: LayoutDashboard, group: "workspace" },
  { label: "Documents", to: "/documents", icon: FileText, group: "workspace" },
  { label: "Folders", to: "/folders", icon: Folder, group: "workspace" },
  { label: "Favorites", to: "/favorites", icon: Star, group: "workspace" },
  { label: "AI Search", to: "/ai-search", icon: Sparkles, group: "workspace" },

  // Manage
  { label: "Categories", to: "/categories", icon: FolderTree, roles: ["ADMIN", "MANAGER"], group: "manage" },
  { label: "Users", to: "/users", icon: Users, roles: ["ADMIN"], group: "manage" },
  { label: "Category Access", to: "/category-access", icon: UserCog, roles: ["ADMIN"], group: "manage" },
  { label: "Departments", to: "/departments", icon: Building2, roles: ["ADMIN"], group: "manage" },

  // Insights
  { label: "Analytics", to: "/analytics", icon: BarChart3, roles: ["ADMIN", "MANAGER"], group: "insights" },
  { label: "Activity", to: "/activity", icon: Activity, roles: ["ADMIN", "MANAGER"], group: "insights" },
  { label: "Notifications", to: "/notifications", icon: Bell, roles: ["ADMIN", "MANAGER"], group: "insights" },
  { label: "Export", to: "/export", icon: Download, roles: ["ADMIN", "MANAGER"], group: "insights" },

  // System
  { label: "Settings", to: "/settings", icon: Settings, roles: ["ADMIN", "MANAGER"], group: "system" },
]

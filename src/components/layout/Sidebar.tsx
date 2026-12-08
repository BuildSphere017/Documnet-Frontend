import logo from "@/assets/logo.png"
import { NavLink } from "react-router-dom"
import { PanelLeftClose, PanelLeftOpen } from "lucide-react"

import { navGroups, navItems, type NavItem } from "@/config/nav"
import { useAuth } from "@/context/AuthContext"
import { cn } from "@/lib/utils"

/**
 * App navigation, grouped into Workspace / Manage / Insights with
 * Settings pinned to the bottom. On desktop it can collapse to an
 * icon rail (state is owned and persisted by AppLayout).
 */
export function Sidebar({
  onNavigate,
  collapsed = false,
  onToggleCollapse,
}: {
  onNavigate?: () => void
  collapsed?: boolean
  onToggleCollapse?: () => void
}) {
  const { user } = useAuth()

  const visible = navItems.filter(
    (item) => !item.roles || (user && item.roles.includes(user.role)),
  )

  const sections = navGroups
    .map((g) => ({ ...g, items: visible.filter((i) => i.group === g.id) }))
    .filter((g) => g.items.length > 0)

  const main = sections.filter((s) => s.id !== "system")
  const system = sections.find((s) => s.id === "system")

  return (
    <aside
      className={cn(
        "flex h-full flex-col border-r border-border bg-card text-card-foreground transition-[width] duration-200",
        collapsed ? "w-[4.5rem]" : "w-64",
      )}
    >
      {/* Logo: same height as the Topbar */}
      <div className="flex h-16 shrink-0 items-center justify-center border-b border-border px-3">
        <img
          src={logo}
          alt="MAKPHALT"
          className={cn(
            "w-auto object-contain",
            collapsed ? "h-9 max-w-[3rem] object-left" : "h-12 max-w-[200px]",
          )}
        />
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-4">
        {main.map((section, idx) => (
          <div key={section.id} className={cn(idx > 0 && "mt-5")}>
            {collapsed ? (
              idx > 0 && <div className="mx-2 mb-3 border-t border-border" aria-hidden="true" />
            ) : (
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {section.label}
              </p>
            )}

            <ul className="space-y-0.5">
              {section.items.map((item) => (
                <li key={item.to}>
                  <SidebarLink item={item} collapsed={collapsed} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 space-y-0.5 border-t border-border p-3">
        {system?.items.map((item) => (
          <SidebarLink key={item.to} item={item} collapsed={collapsed} onNavigate={onNavigate} />
        ))}

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              collapsed && "justify-center px-0",
            )}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-[18px] w-[18px]" aria-hidden="true" />
            ) : (
              <>
                <PanelLeftClose className="h-[18px] w-[18px]" aria-hidden="true" />
                Collapse
              </>
            )}
          </button>
        )}
      </div>
    </aside>
  )
}

function SidebarLink({
  item,
  collapsed,
  onNavigate,
}: {
  item: NavItem
  collapsed: boolean
  onNavigate?: () => void
}) {
  return (
    <NavLink
      to={item.to}
      end={item.to === "/"}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      aria-label={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        cn(
          "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          collapsed && "justify-center px-0",
          isActive
            ? "bg-primary/10 text-primary"
            : "text-foreground/80 hover:bg-muted hover:text-foreground",
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span
              aria-hidden="true"
              className="absolute inset-y-1.5 left-0 w-[3px] rounded-r-full bg-primary"
            />
          )}
          <item.icon
            aria-hidden="true"
            className={cn(
              "h-[18px] w-[18px] shrink-0",
              isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground",
            )}
          />
          {!collapsed && <span className="truncate">{item.label}</span>}
        </>
      )}
    </NavLink>
  )
}

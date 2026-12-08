import { Menu, ChevronDown, LogOut, Settings, Activity } from "lucide-react"
import { useNavigate } from "react-router-dom"

import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ThemeToggle } from "@/components/common/ThemeToggle"

import { useAuth } from "@/context/AuthContext"
import { getInitials } from "@/lib/utils"
import { Breadcrumbs } from "./Breadcrumbs"

const roleLabel: Record<string, string> = {
  ADMIN: "Administrator",
  MANAGER: "Manager",
  SALES: "Sales",
}

export function Topbar({ onOpenSidebar }: { onOpenSidebar: () => void }) {
  const { user, logout, hasRole } = useAuth()
  const navigate = useNavigate()
  const initials = user ? getInitials(user.fullName) : "?"

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-background/95 px-4 backdrop-blur-sm supports-[backdrop-filter]:bg-background/80 sm:px-6">
      <Button
        variant="ghost"
        size="icon"
        onClick={onOpenSidebar}
        aria-label="Open navigation menu"
        className="h-9 w-9 shrink-0 lg:hidden"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </Button>

      <Breadcrumbs />

      <div className="ml-auto flex shrink-0 items-center gap-2">
        <ThemeToggle />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Account menu"
              className="group flex h-10 items-center gap-2.5 rounded-lg px-1.5 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-2"
            >
              <Avatar className="h-8 w-8 shrink-0">
                <AvatarFallback className="bg-primary text-[11px] font-semibold text-primary-foreground dark:text-white">
                  {initials}
                </AvatarFallback>
              </Avatar>

              <div className="hidden min-w-0 text-left sm:block">
                <p className="max-w-[150px] truncate text-[13px] font-semibold leading-4 text-foreground">
                  {user?.fullName}
                </p>
                <p className="mt-0.5 text-[11px] leading-3 text-muted-foreground">
                  {user ? roleLabel[user.role] : ""}
                </p>
              </div>

              <ChevronDown
                aria-hidden="true"
                className="hidden h-3.5 w-3.5 text-muted-foreground transition-transform group-data-[state=open]:rotate-180 sm:block"
              />
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" sideOffset={8} className="w-60 rounded-xl p-1.5">
            <DropdownMenuLabel className="px-3 py-2.5">
              <p className="truncate text-[13px] font-semibold text-foreground">{user?.fullName}</p>
              <p className="mt-0.5 truncate text-[11px] font-normal text-muted-foreground">
                {user?.email || user?.username}
              </p>
            </DropdownMenuLabel>

            <DropdownMenuSeparator />

            {hasRole("ADMIN", "MANAGER") && (
              <>
                <DropdownMenuItem className="cursor-pointer gap-2 rounded-lg" onClick={() => navigate("/settings")}>
                  <Settings className="h-4 w-4" aria-hidden="true" />
                  Profile &amp; settings
                </DropdownMenuItem>
                <DropdownMenuItem className="cursor-pointer gap-2 rounded-lg" onClick={() => navigate("/activity")}>
                  <Activity className="h-4 w-4" aria-hidden="true" />
                  Activity log
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}

            <DropdownMenuItem
              className="cursor-pointer gap-2 rounded-lg text-destructive focus:bg-destructive/10 focus:text-destructive"
              onClick={() => logout()}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}

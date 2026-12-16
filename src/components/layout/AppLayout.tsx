import { lazy, Suspense, useEffect, useState } from "react"
import { Outlet, useLocation } from "react-router-dom"
import { Sidebar } from "./Sidebar"
import { Topbar } from "./Topbar"
import { AIAssistant } from "./AIAssistant"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import { ErrorBoundary } from "@/components/common/ErrorBoundary"

const SIDEBAR_KEY = "makphalt:sidebar-collapsed"

// cmdk is only needed once someone opens the palette (Ctrl/⌘K), so it
// loads on demand instead of shipping in the main bundle.
const CommandPalette = lazy(() =>
  import("./CommandPalette").then((m) => ({ default: m.CommandPalette })),
)

export function AppLayout() {
  const { pathname } = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)
  // Mount the palette on first open, then keep it mounted for its
  // close animation and instant re-opens.
  const [commandLoaded, setCommandLoaded] = useState(false)
  if (commandOpen && !commandLoaded) setCommandLoaded(true)

  // Desktop icon-only sidebar, remembered between visits
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem(SIDEBAR_KEY) === "1",
  )

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      localStorage.setItem(SIDEBAR_KEY, c ? "0" : "1")
      return !c
    })
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setCommandOpen((o) => !o)
      }
    }

    window.addEventListener("keydown", onKey)

    return () => {
      window.removeEventListener("keydown", onKey)
    }
  }, [])

  return (
    <div className="relative flex h-screen overflow-hidden bg-background">

      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <Sidebar collapsed={collapsed} onToggleCollapse={toggleCollapsed} />
      </div>

      {/* Mobile Sidebar */}
      <Sheet
        open={sidebarOpen}
        onOpenChange={setSidebarOpen}
      >
        <SheetContent
          side="left"
          className="
            w-64
            p-0
            [&>button]:hidden
          "
        >
          <Sidebar
            onNavigate={() => setSidebarOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Main Application */}
      <div className="flex min-w-0 flex-1 flex-col">

        <Topbar
          onOpenSidebar={() => setSidebarOpen(true)}
        />

        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
            {/* A crash in one page keeps the sidebar and top bar usable;
                navigating to another page clears it. */}
            <ErrorBoundary key={pathname} inline>
              <Outlet />
            </ErrorBoundary>
          </div>
        </main>

      </div>

      {/* Command Palette */}
      {commandLoaded && (
        <Suspense fallback={null}>
          <CommandPalette
            open={commandOpen}
            onOpenChange={setCommandOpen}
          />
        </Suspense>
      )}

      {/* AI Assistant */}
      <AIAssistant />

    </div>
  )
}
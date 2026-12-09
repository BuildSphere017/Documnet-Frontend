import { Toaster as Sonner } from "sonner"
import { useTheme } from "@/context/ThemeProvider"

type ToasterProps = React.ComponentProps<typeof Sonner>

/**
 * App notifications: a clean card (theme colours) with only the icon tinted
 * by type, shown bottom-right so it never covers the top bar / user menu.
 */
export function Toaster(props: ToasterProps) {
  const { resolved } = useTheme()
  return (
    <Sonner
      theme={resolved}
      position="bottom-right"
      offset={20}
      gap={10}
      visibleToasts={3}
      closeButton
      className="toaster group"
      toastOptions={{
        duration: 3500,
        classNames: {
          toast:
            "group toast relative flex w-full items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 pr-10 text-foreground shadow-lg",
          title: "text-sm font-medium leading-snug",
          description: "text-xs text-muted-foreground",
          icon: "shrink-0",
          success: "[&_[data-icon]]:text-emerald-600 dark:[&_[data-icon]]:text-emerald-400",
          error: "[&_[data-icon]]:text-destructive",
          warning: "[&_[data-icon]]:text-amber-500",
          info: "[&_[data-icon]]:text-primary",
          closeButton:
            "!left-auto !right-2 !top-1/2 !-translate-y-1/2 !translate-x-0 !border-0 !bg-transparent text-muted-foreground hover:!bg-muted hover:text-foreground",
          actionButton: "!bg-primary !text-primary-foreground",
          cancelButton: "!bg-muted !text-muted-foreground",
        },
      }}
      {...props}
    />
  )
}

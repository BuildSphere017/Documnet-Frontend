import { useEffect, useState } from "react"
import { Check, Copy, Link2, Loader2 } from "lucide-react"
import { toast } from "sonner"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { documentService, type ShareResult } from "@/services/document.service"
import { copyLink } from "@/lib/share"
import { getApiErrorMessage } from "@/lib/errors"
import type { DocumentItem } from "@/types"

type ExpiryChoice = "24" | "168" | "720" | "custom" | "never"

/** Backend limit: expiresInHours must be 1..8760 (one year). */
const MAX_HOURS = 8760

const EXPIRY_LABELS: Record<ExpiryChoice, string> = {
  "24": "1 day",
  "168": "7 days",
  "720": "30 days",
  custom: "Pick a date",
  never: "Never expires",
}

function toDateInputValue(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function absoluteLink(url: string) {
  return url.startsWith("http") ? url : `${window.location.origin}${url}`
}

export function ShareDialog({
  doc,
  onOpenChange,
}: {
  doc: DocumentItem | null
  onOpenChange: (open: boolean) => void
}) {
  const [expiry, setExpiry] = useState<ExpiryChoice>("168")
  const [customDate, setCustomDate] = useState("")
  const [password, setPassword] = useState("")
  const [maxViews, setMaxViews] = useState("")
  const [creating, setCreating] = useState(false)
  const [result, setResult] = useState<
    (ShareResult & { link: string; maxViews?: number }) | null
  >(null)
  const [copied, setCopied] = useState(false)

  // Reset the form every time the dialog opens for a document.
  useEffect(() => {
    if (!doc) return
    setExpiry("168")
    setCustomDate("")
    setPassword("")
    setMaxViews("")
    setResult(null)
    setCopied(false)
  }, [doc])

  const today = new Date()
  const minDate = toDateInputValue(new Date(today.getTime() + 86_400_000))
  const maxDate = toDateInputValue(
    new Date(today.getTime() + MAX_HOURS * 3_600_000),
  )

  const expiryHours = (): number | undefined | "invalid" => {
    if (expiry === "never") return undefined
    if (expiry !== "custom") return Number(expiry)
    if (!customDate) return "invalid"
    // Expire at the end of the chosen day (local time).
    const end = new Date(`${customDate}T23:59:59`)
    const hours = Math.ceil((end.getTime() - Date.now()) / 3_600_000)
    if (!Number.isFinite(hours) || hours < 1) return "invalid"
    return Math.min(hours, MAX_HOURS)
  }

  const viewsNumber = maxViews.trim() ? Number(maxViews) : undefined
  const viewsInvalid =
    viewsNumber !== undefined &&
    (!Number.isInteger(viewsNumber) || viewsNumber < 1)
  const hours = expiryHours()
  const canCreate = !creating && hours !== "invalid" && !viewsInvalid

  const create = async () => {
    // canCreate already rules out an invalid expiry, which narrows `hours`.
    if (!doc || !canCreate) return
    setCreating(true)
    try {
      const res = await documentService.share(doc.id, {
        expiresInHours: hours,
        password: password.trim() || undefined,
        maxViews: viewsNumber,
      })
      const link = absoluteLink(res.url)
      setResult({ ...res, link, maxViews: viewsNumber })
      // Best effort: copy straight away so one click is usually enough.
      try {
        await navigator.clipboard.writeText(link)
        setCopied(true)
      } catch {
        /* user can press Copy */
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Couldn't create a share link"))
    } finally {
      setCreating(false)
    }
  }

  const copy = async () => {
    if (!result) return
    await copyLink(result.link)
    setCopied(true)
  }

  const expiresText = result?.expiresAt
    ? `Expires ${new Date(result.expiresAt).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })}`
    : "Never expires"

  return (
    <Dialog open={!!doc} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-primary" />
            Share document
          </DialogTitle>
          <DialogDescription className="line-clamp-2 break-words">
            {doc?.title}
          </DialogDescription>
        </DialogHeader>

        {!result ? (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              void create()
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="share-expiry">Link expires</Label>
              <Select
                value={expiry}
                onValueChange={(v) => setExpiry(v as ExpiryChoice)}
              >
                <SelectTrigger id="share-expiry">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(EXPIRY_LABELS) as ExpiryChoice[]).map((k) => (
                    <SelectItem key={k} value={k}>
                      {EXPIRY_LABELS[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {expiry === "custom" && (
                <Input
                  type="date"
                  aria-label="Expiry date"
                  min={minDate}
                  max={maxDate}
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className="mt-2"
                />
              )}
              {expiry === "custom" && hours === "invalid" && customDate && (
                <p className="text-xs text-destructive">
                  Pick a date in the future (up to one year).
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="share-password">
                Password <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="share-password"
                type="password"
                autoComplete="new-password"
                placeholder="Leave empty for no password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="share-views">
                Maximum views{" "}
                <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="share-views"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                placeholder="Unlimited"
                value={maxViews}
                onChange={(e) => setMaxViews(e.target.value)}
                aria-invalid={viewsInvalid}
              />
              {viewsInvalid && (
                <p className="text-xs text-destructive">
                  Enter a whole number of 1 or more.
                </p>
              )}
            </div>

            <p className="text-xs text-muted-foreground">
              Anyone with the link can open this one document without
              logging in.
            </p>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!canCreate}>
                {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create link
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Input
                readOnly
                value={result.link}
                aria-label="Share link"
                onFocus={(e) => e.currentTarget.select()}
                className="font-mono text-xs"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => void copy()}
                aria-label="Copy link"
                className="shrink-0"
              >
                {copied ? (
                  <Check className="mr-1.5 h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="mr-1.5 h-4 w-4" />
                )}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>

            <ul className="space-y-1 rounded-lg border border-border bg-muted/30 p-3 text-sm">
              <li>{expiresText}</li>
              <li>
                {result.passwordProtected
                  ? "Password protected"
                  : "No password"}
              </li>
              <li>
                {result.maxViews
                  ? `Up to ${result.maxViews} view${result.maxViews === 1 ? "" : "s"}`
                  : "Unlimited views"}
              </li>
            </ul>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setResult(null)
                  setCopied(false)
                }}
              >
                Create another
              </Button>
              <Button type="button" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

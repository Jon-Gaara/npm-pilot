import { useToastStore } from "../../stores/useToastStore"
import { CheckIcon, AlertIcon } from "./Icons"

const TYPE_STYLES: Record<string, string> = {
  success: "border-accent-border bg-paper-1 text-text-primary",
  error: "border-danger-border bg-paper-1 text-danger",
  info: "border-border-1 bg-paper-1 text-text-secondary",
}

export function Toast() {
  const toasts = useToastStore((s) => s.toasts)

  if (toasts.length === 0) return null

  return (
    <div className="fixed bottom-12 right-4 z-[60] flex flex-col gap-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-medium backdrop-blur ${TYPE_STYLES[t.type]}`}
          style={{ boxShadow: "var(--t-shadow-elevated)" }}
        >
          {t.type === "success" && <CheckIcon size={14} className="text-accent" />}
          {t.type === "error" && <AlertIcon size={14} className="text-danger" />}
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  )
}

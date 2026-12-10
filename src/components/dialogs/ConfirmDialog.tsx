import { useUIStore } from "../../stores/useUIStore"
import { TrashIcon } from "../common/Icons"

export function ConfirmDialog() {
  const confirmPayload = useUIStore((s) => s.confirmPayload)
  const closeOverlay = useUIStore((s) => s.closeOverlay)
  const resolveConfirm = useUIStore((s) => s.resolveConfirm)

  if (!confirmPayload || confirmPayload.type !== "uninstall") return null

  const targets =
    confirmPayload.pkgNames && confirmPayload.pkgNames.length > 0
      ? confirmPayload.pkgNames
      : [confirmPayload.pkgName]
  const isBulk = targets.length > 1

  return (
    <>
      <div
        className="fixed inset-0 z-40 backdrop-blur-[2px]"
        style={{ background: "var(--t-overlay)" }}
        onClick={closeOverlay}
      />
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[360px] max-w-[92vw]">
        <div
          className="bg-paper-0 border border-border-1 rounded-2xl p-5"
          style={{ boxShadow: "var(--t-shadow-elevated)" }}
        >
          <div className="flex items-center gap-2.5 mb-2.5">
            <div className="w-8 h-8 rounded-lg bg-danger-surface border border-danger-border/50 text-danger flex items-center justify-center shrink-0">
              <TrashIcon size={15} />
            </div>
            <h3 className="text-sm font-semibold text-text-primary">
              {isBulk ? `确认批量卸载 ${targets.length} 个依赖` : "确认卸载依赖"}
            </h3>
          </div>

          {isBulk ? (
            <div className="text-xs text-text-secondary mb-4 space-y-2">
              <p>即将卸载以下包，该操作会修改当前环境依赖：</p>
              <div className="max-h-28 overflow-y-auto flex flex-wrap gap-1.5 p-2 rounded-lg bg-paper-1 border border-border-0">
                {targets.map((name) => (
                  <span
                    key={name}
                    className="px-2 py-0.5 rounded bg-paper-2 font-mono text-[11px] text-text-primary"
                  >
                    {name}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-text-secondary leading-relaxed mb-5">
              确定要卸载{" "}
              <span className="px-1.5 py-0.5 rounded bg-paper-2 text-text-primary font-mono">
                {confirmPayload.pkgName}
              </span>{" "}
              吗？
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              onClick={closeOverlay}
              className="px-3.5 py-1.5 text-xs font-medium text-text-secondary hover:text-text-primary bg-paper-1 hover:bg-paper-2 border border-border-0 rounded-lg transition-colors"
            >
              取消
            </button>
            <button
              onClick={resolveConfirm}
              className="px-3.5 py-1.5 text-xs font-medium bg-danger-dim hover:bg-danger text-white rounded-lg transition-colors active:scale-[0.98]"
            >
              确认卸载
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

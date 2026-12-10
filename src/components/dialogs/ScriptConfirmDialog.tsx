import { useUIStore, type ScriptChoice } from "../../stores/useUIStore"
import { ShieldIcon } from "../common/Icons"

export function ScriptConfirmDialog() {
  const scriptConfirm = useUIStore((s) => s.scriptConfirm)
  const resolveScriptConfirm = useUIStore((s) => s.resolveScriptConfirm)

  if (!scriptConfirm) return null

  const choose = (choice: ScriptChoice) => resolveScriptConfirm(choice)

  return (
    <>
      <div
        className="fixed inset-0 z-40 backdrop-blur-[2px]"
        style={{ background: "var(--t-overlay)" }}
        onClick={() => choose("skip")}
      />
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[410px] max-w-[92vw]">
        <div
          className="bg-paper-0 border border-border-1 rounded-2xl p-5"
          style={{ boxShadow: "var(--t-shadow-elevated)" }}
        >
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-8 h-8 rounded-lg bg-warn-surface border border-warn-border/50 text-warn flex items-center justify-center shrink-0">
              <ShieldIcon size={16} />
            </div>
            <h3 className="text-sm font-semibold text-text-primary">安装脚本安全确认</h3>
          </div>

          <p className="text-xs text-text-secondary leading-5 mb-1.5">
            包{" "}
            <span className="px-1.5 py-0.5 rounded bg-paper-2 font-mono text-text-primary">
              {scriptConfirm.pkg}
              {scriptConfirm.version ? `@${scriptConfirm.version}` : ""}
            </span>{" "}
            包含生命周期安装脚本，且尚未加入你的白名单。
          </p>
          <p className="text-xs text-warn mb-4">
            默认情况下 npm 会跳过未授权脚本；放行后可在设置中心随时移除。
          </p>

          <div className="space-y-2">
            <button
              onClick={() => choose("allow")}
              className="w-full px-3.5 py-2 text-xs font-medium bg-brand hover:bg-brand-hover text-brand-fg rounded-lg transition-colors"
            >
              加入白名单并执行脚本安装
            </button>
            <button
              onClick={() => choose("skip")}
              className="w-full px-3.5 py-2 text-xs font-medium bg-paper-1 hover:bg-paper-2 text-text-secondary hover:text-text-primary border border-border-0 rounded-lg transition-colors"
            >
              跳过脚本，继续安装
            </button>
            <button
              onClick={() => choose("cancel")}
              className="w-full px-3.5 py-2 text-xs text-text-tertiary hover:text-danger hover:bg-danger-surface/50 rounded-lg transition-colors"
            >
              取消安装
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

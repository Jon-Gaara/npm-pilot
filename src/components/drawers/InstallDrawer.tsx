import { useState } from "react"
import { useUIStore } from "../../stores/useUIStore"
import { useTerminalStore } from "../../stores/useTerminalStore"
import { usePackageStore } from "../../stores/usePackageStore"
import { useProjectStore } from "../../stores/useProjectStore"
import { useToastStore } from "../../stores/useToastStore"
import { useSettingsStore, getRegistryHostLabel } from "../../stores/useSettingsStore"
import { invoke } from "@tauri-apps/api/core"
import { CloseIcon, PackageIcon, ServerIcon } from "../common/Icons"

export function InstallDrawer() {
  const closeOverlay = useUIStore((s) => s.closeOverlay)
  const openSettings = useUIStore((s) => s.openSettings)
  const mode = useProjectStore((s) => s.mode)
  const defaultSaveExact = useSettingsStore((s) => s.defaultSaveExact)
  const customRegistry = useSettingsStore((s) => s.customRegistry)
  const systemRegistry = useSettingsStore((s) => s.systemRegistry)

  const [pkgName, setPkgName] = useState("")
  const [version, setVersion] = useState("")
  const [saveTarget, setSaveTarget] = useState<"dependencies" | "devDependencies" | "no-save">("dependencies")
  const [exact, setExact] = useState(defaultSaveExact)
  const [installing, setInstalling] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const effectiveRegistry = customRegistry || systemRegistry

  const handleInstall = async () => {
    const name = pkgName.trim()
    if (!name) {
      setError("请输入包名")
      return
    }
    if (!/^[a-z0-9@][a-z0-9-._~@/]*$/.test(name)) {
      setError("包名包含非法字符")
      return
    }
    const v = version.trim()
    if (v && !/^[0-9a-zA-Z.*+\-^~><=\s]+$/.test(v)) {
      setError("版本号包含非法字符")
      return
    }

    setInstalling(true)
    setError(null)

    const terminalStore = useTerminalStore.getState()
    const label = version
      ? `npm install ${mode === "global" ? "-g " : ""}${name}@${version}`
      : `npm install ${mode === "global" ? "-g " : ""}${name}`

    const decision = await useUIStore.getState().ensureScriptsConfirmed(name, version)
    if (decision === "cancel") {
      setInstalling(false)
      return
    }
    if (decision === "allow") {
      try {
        await invoke("add_allow_scripts", { pkg: name })
      } catch (err) {
        setError(String(err))
        setInstalling(false)
        return
      }
    }

    terminalStore.startOperation(label)

    try {
      await invoke("npm_install_pkg", {
        pkgName: name,
        version: version || null,
        saveTarget: mode === "global" ? undefined : saveTarget,
        exact: mode === "global" ? false : exact,
      })
      const pkgStore = usePackageStore.getState()
      pkgStore.lightRefresh()
      if (useProjectStore.getState().mode === "global") {
        pkgStore.fetchGlobalOutdated()
      } else {
        pkgStore.fetchOutdated()
      }
      useToastStore.getState().push(
        version ? `已安装 ${name}@${version}` : `已安装 ${name}`,
        "success"
      )
      setTimeout(() => closeOverlay(), 1200)
    } catch (err) {
      setError(String(err))
      useToastStore.getState().push(`安装失败: ${String(err)}`, "error")
    } finally {
      setInstalling(false)
    }
  }

  return (
    <>
      <div
        className="fixed inset-0 z-40 backdrop-blur-[2px]"
        style={{ background: "var(--t-overlay)" }}
        onClick={closeOverlay}
      />
      <aside
        className="fixed right-0 top-0 h-full w-[380px] bg-paper-0 border-l border-border-1 z-50 flex flex-col"
        style={{ boxShadow: "var(--t-shadow-elevated)" }}
      >
        <div className="flex items-center justify-between px-5 h-12 border-b border-border-0 bg-paper-1">
          <div className="flex items-center gap-2">
            <PackageIcon size={15} className="text-brand" />
            <h2 className="text-sm font-semibold text-text-primary">
              {mode === "global" ? "安装全局包" : "安装项目依赖"}
            </h2>
          </div>
          <button
            onClick={closeOverlay}
            aria-label="关闭"
            className="p-1.5 rounded-lg text-text-tertiary hover:text-text-primary hover:bg-paper-2 transition-colors"
          >
            <CloseIcon size={15} />
          </button>
        </div>

        <div className="flex-1 p-5 space-y-4 overflow-y-auto">
          {/* Active Registry indicator */}
          {effectiveRegistry && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-paper-1 border border-border-0 text-xs">
              <span className="inline-flex items-center gap-1.5 text-text-tertiary">
                <ServerIcon size={12} />
                安装源
              </span>
              <button
                onClick={() => openSettings("registry")}
                className="font-mono text-text-secondary hover:text-brand truncate max-w-[210px] transition-colors"
                title={effectiveRegistry}
              >
                {getRegistryHostLabel(effectiveRegistry)}
              </button>
            </div>
          )}

          {/* Package name */}
          <div>
            <label className="text-xs font-medium text-text-secondary block mb-1.5">包名</label>
            <input
              type="text"
              value={pkgName}
              onChange={(e) => setPkgName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !installing && pkgName.trim()) handleInstall()
              }}
              placeholder="例如: react, lodash, @types/react"
              disabled={installing}
              autoFocus
              className="w-full bg-paper-1 rounded-lg px-3 py-2 text-sm text-text-primary placeholder-text-quaternary border border-border-0 focus:outline-none focus:border-brand focus:bg-paper-0 disabled:opacity-50 transition-colors"
            />
          </div>

          {/* Version */}
          <div>
            <label className="text-xs font-medium text-text-secondary block mb-1.5">
              版本 <span className="text-text-quaternary font-normal">（可选，留空默认 latest）</span>
            </label>
            <input
              type="text"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !installing && pkgName.trim()) handleInstall()
              }}
              placeholder="latest"
              disabled={installing}
              className="w-full bg-paper-1 rounded-lg px-3 py-2 text-sm font-mono text-text-primary placeholder-text-quaternary border border-border-0 focus:outline-none focus:border-brand focus:bg-paper-0 disabled:opacity-50 transition-colors"
            />
          </div>

          {/* Local-only save options */}
          {mode !== "global" && (
            <>
              <div>
                <label className="text-xs font-medium text-text-secondary block mb-1.5">依赖类型</label>
                <div className="grid grid-cols-3 gap-2">
                  {(["dependencies", "devDependencies", "no-save"] as const).map((target) => (
                    <button
                      key={target}
                      type="button"
                      onClick={() => setSaveTarget(target)}
                      disabled={installing}
                      className={`px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                        saveTarget === target
                          ? "border-brand bg-brand-surface text-brand"
                          : "border-border-0 bg-paper-1 text-text-secondary hover:border-border-1 hover:text-text-primary"
                      } disabled:opacity-50`}
                    >
                      {target === "dependencies" ? "生产依赖" : target === "devDependencies" ? "开发依赖" : "不写入"}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-text-secondary cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={exact}
                  onChange={(e) => setExact(e.target.checked)}
                  disabled={installing}
                  className="accent-brand rounded"
                />
                <span>--save-exact（锁定精确版本号）</span>
              </label>
            </>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-danger-surface border border-danger-border/60 text-xs text-danger">
              {error}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-border-0 bg-paper-1">
          <button
            onClick={handleInstall}
            disabled={installing || !pkgName.trim()}
            className="w-full py-2.5 rounded-lg bg-brand hover:bg-brand-hover text-brand-fg text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-150 active:scale-[0.99]"
          >
            {installing ? "正在安装..." : "立即安装"}
          </button>
        </div>
      </aside>
    </>
  )
}

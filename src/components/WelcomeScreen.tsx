import { useState } from "react"
import { useProjectStore } from "../stores/useProjectStore"
import { useUIStore } from "../stores/useUIStore"
import { useSettingsStore, THEME_META, getRegistryHostLabel } from "../stores/useSettingsStore"
import {
  PackageIcon,
  FolderOpenIcon,
  GlobeIcon,
  PaletteIcon,
  SettingsIcon,
  RefreshIcon,
  ClockIcon,
  AlertIcon,
  ServerIcon,
} from "./common/Icons"

export function WelcomeScreen() {
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const env = useProjectStore((s) => s.env)
  const envError = useProjectStore((s) => s.envError)
  const screen = useProjectStore((s) => s.screen)
  const openFolderDialog = useProjectStore((s) => s.openFolderDialog)
  const openProject = useProjectStore((s) => s.openProject)
  const detectEnv = useProjectStore((s) => s.detectEnv)
  const enterGlobalMode = useProjectStore((s) => s.enterGlobalMode)
  const initPackageJson = useProjectStore((s) => s.initPackageJson)

  const openSettings = useUIStore((s) => s.openSettings)
  const theme = useSettingsStore((s) => s.theme)
  const cycleTheme = useSettingsStore((s) => s.cycleTheme)
  const customRegistry = useSettingsStore((s) => s.customRegistry)
  const systemRegistry = useSettingsStore((s) => s.systemRegistry)
  const recentProjects = useSettingsStore((s) => s.recentProjects)

  const nodeOk = !!env?.node_version
  const npmOk = !!env?.npm_version
  const isNoPackageJson = screen === "no-package-json"
  const effectiveRegistry = customRegistry || systemRegistry

  const handleOpenProject = async () => {
    setOpening(true)
    setError(null)
    try {
      await openFolderDialog()
    } catch (err) {
      setError(String(err))
    } finally {
      setOpening(false)
    }
  }

  const handleOpenRecent = async (path: string) => {
    setOpening(true)
    setError(null)
    try {
      await openProject(path)
    } catch (err) {
      setError(String(err))
    } finally {
      setOpening(false)
    }
  }

  return (
    <div className="relative flex flex-col items-center justify-center h-full px-6 select-none bg-paper-0">
      {/* Top-right utility actions */}
      <div className="absolute top-4 right-5 flex items-center gap-2">
        <button
          onClick={cycleTheme}
          title={`当前主题：${THEME_META[theme].name}（点击切换）`}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-text-secondary hover:text-text-primary bg-paper-1 hover:bg-paper-2 border border-border-0 transition-colors"
        >
          <PaletteIcon size={14} />
          <span>{THEME_META[theme].name}</span>
        </button>
        <button
          onClick={() => openSettings()}
          title="打开设置中心 (⌘,)"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-text-secondary hover:text-text-primary bg-paper-1 hover:bg-paper-2 border border-border-0 transition-colors"
        >
          <SettingsIcon size={14} />
          <span>设置</span>
        </button>
      </div>

      <div className="w-full max-w-xl flex flex-col items-center gap-7">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center gap-2.5">
          <div className="w-14 h-14 rounded-2xl bg-brand-surface border border-brand-border/70 text-brand flex items-center justify-center shadow-sm">
            <PackageIcon size={28} />
          </div>
          <h1 className="text-2xl font-semibold text-text-primary tracking-tight">npm pilot</h1>
          <p className="text-sm text-text-secondary">轻量直观的本地项目与全局 npm 依赖管理台</p>
        </div>

        {/* No package.json banner */}
        {isNoPackageJson && (
          <div className="w-full px-4 py-2.5 rounded-xl bg-warn-surface border border-warn-border/60 text-xs text-warn flex items-center justify-center gap-2">
            <AlertIcon size={15} />
            <span>所选目录中未检测到 package.json，可直接初始化或重新选择目录</span>
          </div>
        )}

        {/* Primary Entry Cards */}
        {isNoPackageJson ? (
          <div className="flex items-center gap-3">
            <button
              onClick={initPackageJson}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand hover:bg-brand-hover rounded-xl text-brand-fg text-sm font-medium transition-colors active:scale-[0.98]"
            >
              <PackageIcon size={16} />
              初始化 package.json
            </button>
            <button
              onClick={handleOpenProject}
              disabled={opening}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-paper-1 hover:bg-paper-2 rounded-xl text-text-secondary hover:text-text-primary text-sm font-medium border border-border-0 transition-colors active:scale-[0.98]"
            >
              <FolderOpenIcon size={16} />
              {opening ? "正在打开..." : "重新选择目录"}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full">
            <button
              onClick={handleOpenProject}
              disabled={!nodeOk || opening}
              className="group text-left p-4 rounded-xl bg-paper-1 hover:bg-paper-2 border border-brand-border/60 hover:border-brand transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.99]"
            >
              <div className="w-9 h-9 rounded-lg bg-brand-surface text-brand border border-brand-border/50 flex items-center justify-center mb-3">
                <FolderOpenIcon size={18} />
              </div>
              <div className="text-sm font-semibold text-text-primary">
                {opening ? "正在打开..." : "打开本地项目"}
              </div>
              <p className="text-xs text-text-tertiary mt-1 leading-relaxed">
                选择包含 package.json 的目录，支持版本检查与一键升级
              </p>
            </button>

            <button
              onClick={enterGlobalMode}
              disabled={!nodeOk}
              className="group text-left p-4 rounded-xl bg-paper-1 hover:bg-paper-2 border border-border-0 hover:border-border-1 transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.99]"
            >
              <div className="w-9 h-9 rounded-lg bg-accent-surface text-accent border border-accent-border/50 flex items-center justify-center mb-3">
                <GlobeIcon size={18} />
              </div>
              <div className="text-sm font-semibold text-text-primary">管理全局环境</div>
              <p className="text-xs text-text-tertiary mt-1 leading-relaxed">
                查看、升级或清理本机全局安装的 CLI 工具包
              </p>
            </button>
          </div>
        )}

        {/* Recent Projects */}
        {!isNoPackageJson && recentProjects.length > 0 && (
          <div className="w-full rounded-xl border border-border-0 bg-paper-1 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs text-text-tertiary px-1">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <ClockIcon size={13} />
                最近打开的项目
              </span>
              <span className="text-[11px] text-text-quaternary">点击快速进入</span>
            </div>
            <div className="space-y-1 max-h-28 overflow-y-auto">
              {recentProjects.slice(0, 4).map((path) => {
                const folderName = path.split(/[\\/]/).filter(Boolean).pop() || path
                return (
                  <button
                    key={path}
                    onClick={() => handleOpenRecent(path)}
                    disabled={!nodeOk || opening}
                    className="w-full flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-lg text-left hover:bg-paper-2 transition-colors disabled:opacity-40"
                  >
                    <span className="text-xs font-medium text-text-primary truncate">{folderName}</span>
                    <span className="text-[11px] font-mono text-text-quaternary truncate max-w-[300px]">
                      {path}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Errors */}
        {error && (
          <div className="w-full px-4 py-2.5 rounded-xl bg-danger-surface border border-danger-border/60 text-xs text-danger">
            {error}
          </div>
        )}

        {envError && (
          <div className="w-full px-4 py-3 rounded-xl bg-danger-surface border border-danger-border/60 text-xs text-danger flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium">环境检测失败</p>
              <p className="mt-0.5 text-danger/80 break-all">{envError}</p>
            </div>
            <button
              onClick={detectEnv}
              className="px-3 py-1.5 rounded-lg bg-danger-dim text-white hover:bg-danger transition-colors shrink-0"
            >
              重新检测
            </button>
          </div>
        )}

        {/* Compact Environment Status Strip */}
        {env && !envError && (
          <div className="w-full flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-border-0 bg-paper-1 text-xs">
            <div className="flex flex-wrap items-center gap-4 font-mono">
              <span className="inline-flex items-center gap-1.5 text-text-secondary">
                <span className={`w-1.5 h-1.5 rounded-full ${nodeOk ? "bg-accent" : "bg-danger"}`} />
                Node {nodeOk ? `v${env.node_version}` : "未检测到"}
              </span>
              <span className="inline-flex items-center gap-1.5 text-text-secondary">
                <span className={`w-1.5 h-1.5 rounded-full ${npmOk ? "bg-accent" : "bg-danger"}`} />
                npm {npmOk ? `v${env.npm_version}` : "未检测到"}
              </span>
              {env.version_manager && env.version_manager !== "none" && (
                <span className="text-text-tertiary">{env.version_manager}</span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {effectiveRegistry && (
                <button
                  onClick={() => openSettings("registry")}
                  title={`当前目标源：${effectiveRegistry}（点击修改）`}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-paper-2 hover:bg-paper-3 text-text-secondary hover:text-text-primary font-mono text-[11px] transition-colors"
                >
                  <ServerIcon size={11} />
                  <span className="truncate max-w-[160px]">{getRegistryHostLabel(effectiveRegistry)}</span>
                </button>
              )}
              <button
                onClick={detectEnv}
                title="重新检测环境"
                className="p-1 rounded-md text-text-tertiary hover:text-text-primary hover:bg-paper-2 transition-colors"
              >
                <RefreshIcon size={13} />
              </button>
            </div>
          </div>
        )}

        {env && !nodeOk && (
          <p className="text-xs text-text-tertiary">
            npm pilot 需要 Node.js 环境，请前往{" "}
            <a href="https://nodejs.org" className="text-brand hover:underline">
              nodejs.org
            </a>{" "}
            下载安装 LTS 版本。
          </p>
        )}
      </div>
    </div>
  )
}

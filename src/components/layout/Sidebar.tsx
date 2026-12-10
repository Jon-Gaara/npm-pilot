import { useMemo } from "react"
import { useProjectStore } from "../../stores/useProjectStore"
import { usePackageStore } from "../../stores/usePackageStore"
import { useUIStore } from "../../stores/useUIStore"
import { isMajorUpgrade, isNewerVersion } from "../../utils/semver"
import {
  PackageIcon,
  FolderOpenIcon,
  GlobeIcon,
  SettingsIcon,
} from "../common/Icons"

export function Sidebar() {
  const mode = useProjectStore((s) => s.mode)
  const switchMode = useProjectStore((s) => s.switchMode)
  const projectInfo = useProjectStore((s) => s.projectInfo)
  const openFolderDialog = useProjectStore((s) => s.openFolderDialog)
  const env = useProjectStore((s) => s.env)

  const installed = usePackageStore((s) => s.installed)
  const outdated = usePackageStore((s) => s.outdated)
  const filters = usePackageStore((s) => s.filters)
  const toggleFilter = usePackageStore((s) => s.toggleFilter)
  const openSettings = useUIStore((s) => s.openSettings)

  // 计算实时统计数据（全部 / 可更新 / Major 跨版本）
  const stats = useMemo(() => {
    const base: Record<string, string> =
      Object.keys(installed).length > 0
        ? installed
        : Object.fromEntries(Object.keys(outdated).map((k) => [k, outdated[k]?.current ?? ""]))

    let total = 0
    let updatable = 0
    let major = 0

    for (const [name, current] of Object.entries(base)) {
      total++
      const info = outdated[name]
      if (!info) continue
      const canWanted = isNewerVersion(current, info.wanted)
      const canLatest = isNewerVersion(current, info.latest)
      if (canWanted || canLatest) {
        updatable++
        const target = [info.latest, info.wanted].find((v) => isNewerVersion(current, v))
        if (target && isMajorUpgrade(current, target)) {
          major++
        }
      }
    }
    return { total, updatable, major }
  }, [installed, outdated])

  const resetLocalFilters = () => {
    if (filters.outdatedOnly) toggleFilter("outdatedOnly")
    if (filters.majorOnly) toggleFilter("majorOnly")
  }

  const resetGlobalFilters = () => {
    if (filters.showOutdatedOnly) toggleFilter("showOutdatedOnly")
  }

  const localAllActive = !filters.outdatedOnly && !filters.majorOnly
  const globalAllActive = !filters.showOutdatedOnly

  return (
    <aside className="w-[232px] shrink-0 flex flex-col border-r border-border-0 bg-paper-1 select-none">
      {/* Brand Bar */}
      <div className="h-12 px-3.5 border-b border-border-0 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-brand-surface border border-brand-border/60 text-brand flex items-center justify-center shrink-0">
            <PackageIcon size={15} />
          </div>
          <span className="text-sm font-semibold text-text-primary tracking-tight truncate">
            npm pilot
          </span>
        </div>
        <button
          onClick={() => openSettings()}
          title="设置中心 (⌘,)"
          className="p-1.5 rounded-lg text-text-tertiary hover:text-text-primary hover:bg-paper-2 transition-colors"
        >
          <SettingsIcon size={15} />
        </button>
      </div>

      {/* Mode Switcher */}
      <div className="px-3 pt-3.5 pb-4">
        <div className="grid grid-cols-2 p-0.5 rounded-xl bg-paper-2 border border-border-0">
          <button
            onClick={() => switchMode("local")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-all duration-150 ${
              mode === "local"
                ? "bg-paper-0 text-text-primary shadow-sm"
                : "text-text-tertiary hover:text-text-secondary"
            }`}
          >
            <FolderOpenIcon size={13} />
            本地项目
          </button>
          <button
            onClick={() => switchMode("global")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition-all duration-150 ${
              mode === "global"
                ? "bg-paper-0 text-text-primary shadow-sm"
                : "text-text-tertiary hover:text-text-secondary"
            }`}
          >
            <GlobeIcon size={13} />
            全局环境
          </button>
        </div>
      </div>

      {/* Navigation Filters with Live Counts */}
      <div className="px-3 space-y-1">
        <div className="px-2 pb-1.5 text-[11px] font-medium text-text-quaternary">依赖视图</div>

        {mode === "local" ? (
          <>
            <button
              onClick={resetLocalFilters}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors ${
                localAllActive
                  ? "bg-brand-surface text-brand font-medium border border-brand-border/50"
                  : "text-text-secondary hover:text-text-primary hover:bg-paper-2 border border-transparent"
              }`}
            >
              <span>全部依赖</span>
              <span className="font-mono text-[11px] opacity-85">{stats.total}</span>
            </button>

            <button
              onClick={() => toggleFilter("outdatedOnly")}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors ${
                filters.outdatedOnly
                  ? "bg-accent-surface text-accent font-medium border border-accent-border/50"
                  : "text-text-secondary hover:text-text-primary hover:bg-paper-2 border border-transparent"
              }`}
            >
              <span>可更新版本</span>
              <span
                className={`px-1.5 py-0.5 rounded font-mono text-[11px] ${
                  stats.updatable > 0
                    ? "bg-accent-surface text-accent"
                    : "text-text-quaternary"
                }`}
              >
                {stats.updatable}
              </span>
            </button>

            <button
              onClick={() => toggleFilter("majorOnly")}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors ${
                filters.majorOnly
                  ? "bg-warn-surface text-warn font-medium border border-warn-border/50"
                  : "text-text-secondary hover:text-text-primary hover:bg-paper-2 border border-transparent"
              }`}
            >
              <span>Major 跨版本</span>
              <span
                className={`px-1.5 py-0.5 rounded font-mono text-[11px] ${
                  stats.major > 0 ? "bg-warn-surface text-warn" : "text-text-quaternary"
                }`}
              >
                {stats.major}
              </span>
            </button>
          </>
        ) : (
          <>
            <button
              onClick={resetGlobalFilters}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors ${
                globalAllActive
                  ? "bg-brand-surface text-brand font-medium border border-brand-border/50"
                  : "text-text-secondary hover:text-text-primary hover:bg-paper-2 border border-transparent"
              }`}
            >
              <span>全部全局包</span>
              <span className="font-mono text-[11px] opacity-85">{stats.total}</span>
            </button>

            <button
              onClick={() => toggleFilter("showOutdatedOnly")}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors ${
                filters.showOutdatedOnly
                  ? "bg-accent-surface text-accent font-medium border border-accent-border/50"
                  : "text-text-secondary hover:text-text-primary hover:bg-paper-2 border border-transparent"
              }`}
            >
              <span>可更新版本</span>
              <span
                className={`px-1.5 py-0.5 rounded font-mono text-[11px] ${
                  stats.updatable > 0
                    ? "bg-accent-surface text-accent"
                    : "text-text-quaternary"
                }`}
              >
                {stats.updatable}
              </span>
            </button>
          </>
        )}
      </div>

      {/* Bottom Context Card */}
      <div className="mt-auto p-3">
        {mode === "local" ? (
          projectInfo ? (
            <div className="p-3 rounded-xl bg-paper-2/80 border border-border-0 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-text-primary truncate">
                  {projectInfo.name}
                </span>
                {projectInfo.has_lock_file && (
                  <span className="px-1.5 py-0.5 rounded bg-paper-3 text-[10px] font-mono text-text-secondary shrink-0">
                    lock
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-[11px] text-text-tertiary font-mono">
                <span>v{projectInfo.version}</span>
                <span>·</span>
                <span>
                  {projectInfo.dep_count} prod / {projectInfo.dev_dep_count} dev
                </span>
              </div>
              <div
                title={projectInfo.path}
                className="text-[11px] text-text-quaternary truncate font-mono"
              >
                {projectInfo.path}
              </div>
              <button
                onClick={openFolderDialog}
                className="w-full mt-1 py-1.5 rounded-lg text-xs font-medium text-brand bg-brand-surface/70 hover:bg-brand-surface border border-brand-border/40 transition-colors"
              >
                切换项目目录
              </button>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-paper-2/70 border border-border-0 space-y-2 text-center">
              <button
                onClick={openFolderDialog}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-brand hover:bg-brand-hover rounded-lg text-brand-fg transition-colors"
              >
                <FolderOpenIcon size={14} />
                选择项目文件夹
              </button>
              <p className="text-[11px] text-text-quaternary">选择一个包含 package.json 的目录</p>
            </div>
          )
        ) : (
          <div className="p-3 rounded-xl bg-paper-2/80 border border-border-0 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-text-primary">全局 npm 环境</span>
              {env?.global_prefix && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                    env.global_prefix_writable
                      ? "bg-accent-surface text-accent"
                      : "bg-warn-surface text-warn"
                  }`}
                >
                  {env.global_prefix_writable ? "可写" : "只读"}
                </span>
              )}
            </div>
            {env?.node_version && (
              <div className="text-[11px] text-text-tertiary font-mono">
                Node v{env.node_version} · npm v{env.npm_version}
              </div>
            )}
            <div
              title={env?.global_prefix || ""}
              className="text-[11px] text-text-quaternary break-all font-mono line-clamp-2"
            >
              {env?.global_prefix || "操作全局安装的 npm 包"}
            </div>
          </div>
        )}
      </div>
    </aside>
  )
}

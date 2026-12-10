import { useProjectStore } from "../../stores/useProjectStore"
import { usePackageStore } from "../../stores/usePackageStore"
import { useUIStore } from "../../stores/useUIStore"
import {
  useSettingsStore,
  THEME_META,
  getRegistryHostLabel,
} from "../../stores/useSettingsStore"
import {
  SearchIcon,
  RefreshIcon,
  PlusIcon,
  PaletteIcon,
  SettingsIcon,
  ServerIcon,
  CloseIcon,
  ArrowUpDownIcon,
} from "../common/Icons"

export function TopBar() {
  const mode = useProjectStore((s) => s.mode)
  const query = usePackageStore((s) => s.query)
  const setQuery = usePackageStore((s) => s.setQuery)
  const sortBy = usePackageStore((s) => s.sortBy)
  const setSortBy = usePackageStore((s) => s.setSortBy)
  const refreshing = usePackageStore((s) => s.status === "loading")
  const fetchOutdated = usePackageStore((s) => s.fetchOutdated)
  const fetchGlobalOutdated = usePackageStore((s) => s.fetchGlobalOutdated)

  const openInstallDrawer = useUIStore((s) => s.openInstallDrawer)
  const openSettings = useUIStore((s) => s.openSettings)

  const theme = useSettingsStore((s) => s.theme)
  const cycleTheme = useSettingsStore((s) => s.cycleTheme)
  const customRegistry = useSettingsStore((s) => s.customRegistry)
  const systemRegistry = useSettingsStore((s) => s.systemRegistry)

  const effectiveRegistry = customRegistry || systemRegistry
  const registryLabel = getRegistryHostLabel(effectiveRegistry)
  const isCustomRegistry = Boolean(customRegistry)

  const handleRefresh = () => {
    if (mode === "global") {
      fetchGlobalOutdated()
    } else {
      fetchOutdated()
    }
  }

  return (
    <header className="flex items-center gap-2.5 px-4 h-12 border-b border-border-0 bg-paper-0 shrink-0">
      {/* Search */}
      <div className="flex-1 max-w-xs relative group">
        <SearchIcon
          size={14}
          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-quaternary pointer-events-none"
        />
        <input
          id="npm-pilot-search"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜索包名..."
          className="w-full bg-paper-1 rounded-lg pl-8 pr-12 py-1.5 text-xs text-text-primary placeholder-text-quaternary border border-border-0 focus:outline-none focus:border-brand focus:bg-paper-0 transition-colors"
        />
        {query ? (
          <button
            onClick={() => setQuery("")}
            aria-label="清空搜索"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-text-quaternary hover:text-text-secondary"
          >
            <CloseIcon size={12} />
          </button>
        ) : (
          <kbd className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-mono text-text-quaternary bg-paper-2 px-1.5 py-0.5 rounded border border-border-0 hidden sm:inline">
            ⌘K
          </kbd>
        )}
      </div>

      {/* Sort Selector */}
      <div className="relative hidden md:flex items-center">
        <ArrowUpDownIcon
          size={13}
          className="absolute left-2.5 text-text-tertiary pointer-events-none"
        />
        <select
          aria-label="排序方式"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as "name" | "upgrade-gap" | "type")}
          className="appearance-none bg-paper-1 hover:bg-paper-2 text-xs text-text-secondary border border-border-0 rounded-lg pl-7 pr-6 py-1.5 focus:outline-none focus:border-brand cursor-pointer transition-colors"
        >
          <option value="name">按名称</option>
          <option value="upgrade-gap">按版本跨度</option>
          <option value="type">按依赖类型</option>
        </select>
      </div>

      <div className="flex-1" />

      {/* Active Registry Pill */}
      {effectiveRegistry && (
        <button
          onClick={() => openSettings("registry")}
          title={`当前目标源：${effectiveRegistry}${isCustomRegistry ? "（已覆盖系统源）" : "（跟随系统环境）"}，点击修改`}
          className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-colors max-w-[190px] ${
            isCustomRegistry
              ? "bg-brand-surface/60 text-brand border-brand-border/50 hover:bg-brand-surface"
              : "bg-paper-1 text-text-tertiary border-border-0 hover:text-text-secondary hover:bg-paper-2"
          }`}
        >
          <ServerIcon size={12} />
          <span className="truncate">{registryLabel}</span>
        </button>
      )}

      {/* Refresh button */}
      <button
        onClick={handleRefresh}
        disabled={refreshing}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-text-secondary hover:text-text-primary bg-paper-1 hover:bg-paper-2 border border-border-0 rounded-lg disabled:opacity-45 transition-colors whitespace-nowrap"
      >
        <RefreshIcon size={13} className={refreshing ? "animate-spin text-brand" : ""} />
        <span>{refreshing ? "检查中..." : "检查更新"}</span>
      </button>

      {/* Install button */}
      <button
        onClick={openInstallDrawer}
        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-brand hover:bg-brand-hover text-brand-fg rounded-lg transition-all duration-150 active:scale-[0.98] whitespace-nowrap"
      >
        <PlusIcon size={14} />
        <span>安装新包</span>
      </button>

      {/* Quick Theme Switch & Settings */}
      <div className="flex items-center gap-1 pl-1 border-l border-border-0">
        <button
          onClick={cycleTheme}
          title={`切换主题（当前：${THEME_META[theme].name}）`}
          className="p-1.5 rounded-lg text-text-tertiary hover:text-text-primary hover:bg-paper-2 transition-colors"
        >
          <PaletteIcon size={15} />
        </button>
        <button
          onClick={() => openSettings()}
          title="设置中心 (⌘,)"
          className="p-1.5 rounded-lg text-text-tertiary hover:text-text-primary hover:bg-paper-2 transition-colors"
        >
          <SettingsIcon size={15} />
        </button>
      </div>
    </header>
  )
}

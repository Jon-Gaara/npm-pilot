import { useMemo } from "react"
import { usePackageStore } from "../../stores/usePackageStore"
import { useProjectStore } from "../../stores/useProjectStore"
import { useSelectionStore } from "../../stores/useSelectionStore"
import { useUIStore } from "../../stores/useUIStore"
import { useSettingsStore } from "../../stores/useSettingsStore"
import { PackageRow } from "./PackageRow"
import { isMajorUpgrade, isNewerVersion } from "../../utils/semver"
import type { PackageEntry } from "../../types"
import { FolderOpenIcon, PackageIcon, CheckIcon, AlertIcon, TrashIcon } from "../common/Icons"

export function PackageTable() {
  const mode = useProjectStore((s) => s.mode)
  const outdated = usePackageStore((s) => s.outdated)
  const installed = usePackageStore((s) => s.installed)
  const status = usePackageStore((s) => s.status)
  const error = usePackageStore((s) => s.error)
  const query = usePackageStore((s) => s.query)
  const sortBy = usePackageStore((s) => s.sortBy)
  const busyRows = usePackageStore((s) => s.busyRows)
  const fetchOutdated = usePackageStore((s) => s.fetchOutdated)
  const fetchGlobalList = usePackageStore((s) => s.fetchGlobalList)
  const upgradeOne = usePackageStore((s) => s.upgradeOne)
  const uninstallOne = usePackageStore((s) => s.uninstallOne)

  const projectInfo = useProjectStore((s) => s.projectInfo)
  const filters = usePackageStore((s) => s.filters)

  const selected = useSelectionStore((s) => s.selected)
  const toggle = useSelectionStore((s) => s.toggle)
  const clearAll = useSelectionStore((s) => s.clearAll)
  const selectAll = useSelectionStore((s) => s.selectAll)

  const requestUninstallConfirm = useUIStore((s) => s.requestUninstallConfirm)
  const confirmBeforeUninstall = useSettingsStore((s) => s.confirmBeforeUninstall)

  const entries = useMemo(() => {
    const base: Record<string, string> =
      Object.keys(installed).length > 0
        ? installed
        : Object.fromEntries(Object.keys(outdated).map((k) => [k, outdated[k]?.current ?? ""]))

    let list: PackageEntry[] = Object.entries(base).map(([name, current]) => {
      const updateInfo = outdated[name]
      const hasWantedUpdate = isNewerVersion(current, updateInfo?.wanted)
      const hasLatestUpdate = isNewerVersion(current, updateInfo?.latest)
      return {
        name,
        current,
        wanted: updateInfo?.wanted,
        latest: updateInfo?.latest,
        dep_type: mode === "global" ? "global" : (updateInfo?.dep_type ?? "dependencies"),
        hasUpdate: hasWantedUpdate || hasLatestUpdate,
      }
    })

    if (mode === "global") {
      if (filters.showOutdatedOnly) {
        list = list.filter((pkg) => pkg.hasUpdate)
      }
    } else {
      if (filters.outdatedOnly) {
        list = list.filter((pkg) => pkg.hasUpdate)
      }
      if (filters.majorOnly) {
        list = list.filter((pkg) => {
          const target = [pkg.latest, pkg.wanted].find((v) => isNewerVersion(pkg.current, v))
          return target ? isMajorUpgrade(pkg.current, target) : false
        })
      }
    }

    if (query) {
      list = list.filter((pkg) => pkg.name.toLowerCase().includes(query.toLowerCase()))
    }

    const sorted = [...list]
    switch (sortBy) {
      case "upgrade-gap": {
        sorted.sort((a, b) => {
          const gap = (p: PackageEntry) => {
            const target = [p.latest, p.wanted].find((v) => isNewerVersion(p.current, v))
            if (!target) return 0
            const c = parseInt(p.current.split(".")[0], 10) || 0
            const l = parseInt(target.split(".")[0], 10) || 0
            return Math.max(0, l - c)
          }
          return gap(b) - gap(a)
        })
        break
      }
      case "type": {
        sorted.sort((a, b) => a.dep_type.localeCompare(b.dep_type))
        break
      }
      case "name":
      default: {
        sorted.sort((a, b) => a.name.localeCompare(b.name))
        break
      }
    }

    return sorted
  }, [mode, outdated, installed, query, filters, sortBy])

  const handleUninstallSingle = (name: string) => {
    if (confirmBeforeUninstall) {
      requestUninstallConfirm(name)
    } else {
      uninstallOne(name)
    }
  }

  // No project selected (local mode)
  if (mode === "local" && !projectInfo) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-text-tertiary">
        <div className="w-12 h-12 rounded-2xl bg-paper-1 border border-border-0 flex items-center justify-center text-text-tertiary">
          <FolderOpenIcon size={22} />
        </div>
        <p className="text-sm font-medium text-text-secondary">未选择本地项目</p>
        <p className="text-xs text-text-quaternary">请在左侧边栏选择一个包含 package.json 的目录</p>
      </div>
    )
  }

  // Loading skeleton
  if ((status === "loading" || status === "idle") && entries.length === 0) {
    return (
      <div className="p-5 space-y-2.5">
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="h-10 bg-paper-1 border border-border-0/60 rounded-lg animate-pulse" />
        ))}
      </div>
    )
  }

  // Error state
  if (status === "error" && entries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-text-tertiary px-6 text-center">
        <div className="w-11 h-11 rounded-2xl bg-danger-surface border border-danger-border/50 text-danger flex items-center justify-center">
          <AlertIcon size={20} />
        </div>
        <p className="text-sm font-medium text-text-primary">加载依赖列表失败</p>
        <p className="text-xs text-danger max-w-md break-all">{error}</p>
        <button
          onClick={mode === "local" ? fetchOutdated : fetchGlobalList}
          className="px-4 py-1.5 text-xs font-medium bg-paper-1 hover:bg-paper-2 border border-border-1 rounded-lg text-text-primary transition-colors"
        >
          重试
        </button>
      </div>
    )
  }

  // Empty state
  if (entries.length === 0) {
    let title: string
    let hint: string
    let isAllFresh = false

    if (query) {
      title = "没有匹配的依赖包"
      hint = `未找到名称包含 "${query}" 的包`
    } else if (mode === "global" && filters.showOutdatedOnly) {
      title = "所有全局包已是最新版本"
      hint = "当前环境下没有需要升级的全局包"
      isAllFresh = true
    } else if (mode === "global") {
      title = "尚未安装全局包"
      hint = "点击右上角「安装新包」开始安装全局 CLI 工具"
    } else if (filters.outdatedOnly || filters.majorOnly) {
      title = "没有符合筛选条件的依赖"
      hint = "当前已安装的依赖均已满足最新要求"
      isAllFresh = true
    } else {
      title = "项目暂无已安装依赖"
      hint = "点击右上角「安装新包」为项目添加依赖"
    }

    return (
      <div className="flex flex-col items-center justify-center h-full gap-2.5 text-text-tertiary">
        <div
          className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${
            isAllFresh
              ? "bg-accent-surface border-accent-border/50 text-accent"
              : "bg-paper-1 border-border-0 text-text-tertiary"
          }`}
        >
          {isAllFresh ? <CheckIcon size={20} /> : <PackageIcon size={20} />}
        </div>
        <p className="text-sm font-medium text-text-primary">{title}</p>
        <p className="text-xs text-text-quaternary">{hint}</p>
      </div>
    )
  }

  const handleBulkUpgrade = () => {
    const targets = Array.from(selected)
    clearAll()
    targets.forEach((name) => upgradeOne(name, "wanted"))
  }

  const handleBulkUninstall = () => {
    const targets = Array.from(selected)
    if (targets.length === 0) return
    clearAll()
    if (confirmBeforeUninstall) {
      requestUninstallConfirm(targets[0], targets)
    } else {
      targets.forEach((name) => uninstallOne(name))
    }
  }

  const visibleNames = entries.map((e) => e.name)
  const allVisibleSelected = visibleNames.length > 0 && visibleNames.every((n) => selected.has(n))
  const someSelected = visibleNames.some((n) => selected.has(n))

  const handleToggleAll = () => {
    if (allVisibleSelected) {
      clearAll()
    } else {
      selectAll(visibleNames)
    }
  }

  return (
    <div className="h-full flex flex-col relative bg-paper-0">
      <div className="flex-1 overflow-y-auto">
        <table className="w-full text-sm border-collapse">
          <thead className="sticky top-0 bg-paper-1 z-10 border-b border-border-0">
            <tr className="text-xs text-text-tertiary">
              <th className="text-left pl-4 pr-2 py-2.5 font-medium w-10">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = someSelected && !allVisibleSelected
                  }}
                  onChange={handleToggleAll}
                  aria-label="全选"
                  className="accent-brand rounded-sm cursor-pointer"
                />
              </th>
              <th className="text-left px-3 py-2.5 font-medium">包名</th>
              <th className="text-left px-3 py-2.5 font-medium w-28 whitespace-nowrap">已安装</th>
              <th className="text-left px-3 py-2.5 font-medium w-44 whitespace-nowrap">可升级版本</th>
              <th className="text-right pl-3 pr-4 py-2.5 font-medium w-36 whitespace-nowrap">操作</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <PackageRow
                key={entry.name}
                name={entry.name}
                current={entry.current}
                wanted={entry.wanted}
                latest={entry.latest}
                busy={busyRows.has(entry.name)}
                hasUpdate={entry.hasUpdate}
                selected={selected.has(entry.name)}
                onToggle={() => toggle(entry.name)}
                onUpgrade={(target) => upgradeOne(entry.name, target)}
                onUninstall={() => handleUninstallSingle(entry.name)}
              />
            ))}
          </tbody>
        </table>
      </div>

      {/* Floating Bulk Action Bar */}
      {selected.size > 0 && (
        <div
          className="shrink-0 mx-4 mb-3 px-4 py-2.5 rounded-xl bg-paper-1 border border-border-1 flex items-center gap-3"
          style={{ boxShadow: "var(--t-shadow-elevated)" }}
        >
          <span className="text-xs font-medium text-text-primary">
            已选择 <span className="font-mono text-brand">{selected.size}</span> 个依赖包
          </span>
          <div className="flex-1" />
          <button
            onClick={handleBulkUninstall}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-danger-surface text-danger hover:bg-danger-dim hover:text-white border border-danger-border/50 rounded-lg transition-colors active:scale-[0.98] whitespace-nowrap"
          >
            <TrashIcon size={13} />
            卸载所选
          </button>
          <button
            onClick={handleBulkUpgrade}
            className="px-3.5 py-1.5 text-xs font-medium bg-brand hover:bg-brand-hover text-brand-fg rounded-lg transition-colors active:scale-[0.98] whitespace-nowrap"
          >
            升级所选
          </button>
          <button
            onClick={clearAll}
            className="px-2 py-1.5 text-xs text-text-tertiary hover:text-text-primary transition-colors whitespace-nowrap"
          >
            取消
          </button>
        </div>
      )}
    </div>
  )
}

import { create } from "zustand"
import { invoke } from "@tauri-apps/api/core"
import type { OutdatedInfo, AppMode } from "../types"
import { isNewerVersion } from "../utils/semver"
// 注意：usePackageStore <-> useUIStore 存在循环引用，属有意为之。
// 所有跨 store 调用都通过 getState() 惰性取值，绝不在此模块顶层访问，避免初始化未定义。
import { useTerminalStore } from "./useTerminalStore"
import { useProjectStore } from "./useProjectStore"
import { useUIStore } from "./useUIStore"

type FetchStatus = "idle" | "loading" | "success" | "error"
type SortBy = "name" | "upgrade-gap" | "type"

// 筛选命名约定：
// - outdatedOnly / majorOnly：本地模式（PackageTable 用 hasUpdate / isMajorUpgrade 过滤）
// - showOutdatedOnly：全局模式（含义同为"只显示有更新的"）
interface Filters {
  outdatedOnly: boolean
  majorOnly: boolean
  showOutdatedOnly: boolean
}

interface PackageState {
  outdated: Record<string, OutdatedInfo>
  installed: Record<string, string>
  status: FetchStatus
  error: string | null
  query: string
  sortBy: SortBy
  filters: Filters
  busyRows: Set<string>
  refreshGeneration: number

  fetchOutdated: () => Promise<void>
  fetchGlobalList: () => Promise<void>
  fetchGlobalOutdated: () => Promise<void>
  lightRefresh: (mode?: AppMode) => Promise<void>
  setQuery: (q: string) => void
  setSortBy: (s: SortBy) => void
  toggleFilter: (key: keyof Filters) => void
  setRowBusy: (name: string, busy: boolean) => void
  upgradeOne: (name: string, target: "wanted" | "latest") => Promise<void>
  uninstallOne: (name: string) => Promise<void>
}

let refreshTimer: ReturnType<typeof setTimeout> | null = null

function scheduleFullRefresh(mode?: AppMode) {
  if (refreshTimer) clearTimeout(refreshTimer)
  refreshTimer = setTimeout(() => {
    refreshTimer = null
    const currentMode = mode || useProjectStore.getState().mode
    if (currentMode === "global") {
      usePackageStore.getState().fetchGlobalOutdated()
    } else {
      usePackageStore.getState().fetchOutdated()
    }
  }, 3000)
}

export const usePackageStore = create<PackageState>((set, get) => ({
  outdated: {},
  installed: {},
  status: "idle",
  error: null,
  query: "",
  sortBy: "name",
  filters: { outdatedOnly: false, majorOnly: false, showOutdatedOnly: false },
  busyRows: new Set(),
  refreshGeneration: 0,

  fetchOutdated: async () => {
    set({ status: "loading", error: null })
    const gen = get().refreshGeneration
    try {
      const data = await invoke<Record<string, OutdatedInfo>>("npm_outdated")
      if (get().refreshGeneration !== gen) return
      set({ outdated: data, status: "success" })
    } catch (err) {
      if (get().refreshGeneration !== gen) return
      set({ status: "error", error: String(err) })
    }
  },

  fetchGlobalList: async () => {
    set({ status: "loading", error: null })
    try {
      const data = await invoke<Record<string, string>>("npm_ls_global")
      set({ installed: data, status: "success" })
    } catch (err) {
      set({ status: "error", error: String(err) })
    }
  },

  fetchGlobalOutdated: async () => {
    set({ status: "loading", error: null })
    try {
      const data = await invoke<Record<string, OutdatedInfo>>("npm_outdated_global")
      set({ outdated: data, status: "success" })
    } catch (err) {
      set({ status: "error", error: String(err) })
    }
  },

  lightRefresh: async (mode?: AppMode) => {
    const currentMode = mode || useProjectStore.getState().mode
    try {
      const cmd = currentMode === "global" ? "npm_ls_global" : "npm_ls_depth0"
      const installed = await invoke<Record<string, string>>(cmd)
      set((s) => {
        const patched = { ...s.outdated }
        for (const [name, version] of Object.entries(installed)) {
          if (patched[name]) {
            patched[name] = { ...patched[name], current: version }
          }
        }
        return { installed, outdated: patched }
      })
    } catch {
      /* silent */
    }
  },

  setQuery: (query) => set({ query }),
  setSortBy: (sortBy) => set({ sortBy }),
  toggleFilter: (key) =>
    set((s) => ({ filters: { ...s.filters, [key]: !s.filters[key] } })),

  setRowBusy: (name, busy) =>
    set((s) => {
      const next = new Set(s.busyRows)
      busy ? next.add(name) : next.delete(name)
      return { busyRows: next }
    }),

  upgradeOne: async (name, target) => {
    const { outdated, installed, setRowBusy } = get()
    const info = outdated[name]
    if (!info) return

    const currentVersion = installed[name] || info.current
    // 如果 wanted 不高于当前已安装版本（例如 wanted <= current），自动切到 latest
    const effectiveTarget =
      target === "wanted" && !isNewerVersion(currentVersion, info.wanted)
        ? "latest"
        : target
    const version = effectiveTarget === "wanted" ? info.wanted : info.latest
    // 目标版本不高于当前已安装版本时不执行，防止误降级或重复安装
    if (!isNewerVersion(currentVersion, version)) return
    setRowBusy(name, true)
    set((s) => ({ refreshGeneration: s.refreshGeneration + 1 }))

    const terminalStore = useTerminalStore.getState()
    const mode = useProjectStore.getState().mode

    // 安装前确认脚本：'proceed' 直接装，'allow' 先放行，'skip' 跳过脚本装，'cancel' 中止
    const decision = await useUIStore.getState().ensureScriptsConfirmed(name, version)
    if (decision === "cancel") {
      setRowBusy(name, false)
      return
    }
    if (decision === "allow") {
      try {
        await invoke("add_allow_scripts", { pkg: name })
      } catch (err) {
        terminalStore.pushError(`放行失败: ${String(err)}`)
        setRowBusy(name, false)
        return
      }
    }

    terminalStore.startOperation(`npm install ${name}@${version}`)

    try {
      await invoke("npm_install_pkg", {
        pkgName: name,
        version: version,
        // 全局模式不传 saveTarget（Rust 端按 -g 安装，忽略 saveTarget）
        saveTarget: mode === "global" ? undefined : (info.dep_type === "devDependencies" ? "devDependencies" : "dependencies"),
        exact: false,
      })
      // 事件监听器会自动调用 endOperation，这里不重复调用
      set((s) => ({
        outdated: {
          ...s.outdated,
          [name]: { ...s.outdated[name], current: version },
        },
      }))
      get().lightRefresh()
      scheduleFullRefresh()
    } catch (err) {
      terminalStore.pushError(String(err))
    } finally {
      setRowBusy(name, false)
    }
  },

  uninstallOne: async (name) => {
    const { setRowBusy } = get()
    setRowBusy(name, true)

    const terminalStore = useTerminalStore.getState()
    terminalStore.startOperation(`npm uninstall ${name}`)

    try {
      await invoke("npm_uninstall_pkg", { pkgName: name })
      // 事件监听器会自动调用 endOperation，这里不重复调用
      get().lightRefresh()
      scheduleFullRefresh()
    } catch (err) {
      terminalStore.pushError(String(err))
    } finally {
      setRowBusy(name, false)
    }
  },
}))

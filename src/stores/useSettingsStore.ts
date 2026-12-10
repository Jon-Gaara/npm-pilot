import { create } from "zustand"
import { invoke } from "@tauri-apps/api/core"
import type { PersistedConfig, ThemeId } from "../types"
import { useProjectStore } from "./useProjectStore"
import { usePackageStore } from "./usePackageStore"
import { useToastStore } from "./useToastStore"
import { useTerminalStore } from "./useTerminalStore"

export const THEME_ORDER: ThemeId[] = ["graphite", "daylight", "obsidian"]

export const THEME_META: Record<
  ThemeId,
  { name: string; subtitle: string; preview: { bg: string; sidebar: string; brand: string; accent: string; text: string } }
> = {
  graphite: {
    name: "深邃石墨蓝",
    subtitle: "冷调深灰层叠 · 钴蓝点缀",
    preview: { bg: "#0d1017", sidebar: "#131722", brand: "#4f7cff", accent: "#2dd4bf", text: "#f1f5f9" },
  },
  daylight: {
    name: "清爽极简浅色",
    subtitle: "纯净灰白层次 · 久看不累",
    preview: { bg: "#ffffff", sidebar: "#f5f7fb", brand: "#3b5bdb", accent: "#0ca678", text: "#0f172a" },
  },
  obsidian: {
    name: "暖曜黑钛",
    subtitle: "暖调炭灰基底 · 琥珀铜色",
    preview: { bg: "#121211", sidebar: "#191817", brand: "#e07a2f", accent: "#84cc16", text: "#f5f4f0" },
  },
}

export interface RegistryPreset {
  id: string
  label: string
  description: string
  url: string
}

export const REGISTRY_PRESETS: RegistryPreset[] = [
  {
    id: "system",
    label: "跟随系统环境（默认）",
    description: "自动使用当前本机 npm config 配置的目标源",
    url: "",
  },
  {
    id: "npmjs",
    label: "npm 官方主站",
    description: "第一时间获取最新发布的包版本，避免镜像同步滞后",
    url: "https://registry.npmjs.org/",
  },
  {
    id: "npmmirror",
    label: "淘宝 / 阿里云镜像",
    description: "国内高速镜像源（registry.npmmirror.com）",
    url: "https://registry.npmmirror.com/",
  },
  {
    id: "tencent",
    label: "腾讯云镜像",
    description: "腾讯云国内 npm 镜像源",
    url: "https://mirrors.cloud.tencent.com/npm/",
  },
  {
    id: "huawei",
    label: "华为云镜像",
    description: "华为云国内 npm 镜像源",
    url: "https://repo.huaweicloud.com/repository/npm/",
  },
]

const THEME_STORAGE_KEY = "npm-pilot-theme"

function isValidTheme(v: unknown): v is ThemeId {
  return v === "graphite" || v === "daylight" || v === "obsidian"
}

export function applyThemeToDocument(theme: ThemeId) {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = theme
  }
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    }
  } catch {
    /* ignore storage errors */
  }
}

function getInitialTheme(): ThemeId {
  try {
    if (typeof localStorage !== "undefined") {
      const saved = localStorage.getItem(THEME_STORAGE_KEY)
      if (isValidTheme(saved)) {
        applyThemeToDocument(saved)
        return saved
      }
    }
  } catch {
    /* ignore */
  }
  applyThemeToDocument("graphite")
  return "graphite"
}

export function getRegistryHostLabel(url: string): string {
  const trimmed = url.trim()
  if (!trimmed) return "系统默认源"
  try {
    return new URL(trimmed).host
  } catch {
    return trimmed
  }
}

interface SettingsState {
  initialized: boolean
  theme: ThemeId
  customRegistry: string
  systemRegistry: string
  confirmBeforeUninstall: boolean
  defaultSaveExact: boolean
  autoExpandTerminal: boolean
  recentProjects: string[]
  allowScripts: string[]
  loadingAllowScripts: boolean
  savingRegistry: boolean
  cleaningCache: boolean

  initSettings: () => Promise<void>
  refreshSystemRegistry: () => Promise<void>
  setTheme: (theme: ThemeId) => Promise<void>
  cycleTheme: () => Promise<void>
  setCustomRegistry: (url: string) => Promise<void>
  syncSystemRegistry: (url: string) => Promise<void>
  updatePreferences: (patch: {
    confirmBeforeUninstall?: boolean
    defaultSaveExact?: boolean
    autoExpandTerminal?: boolean
  }) => Promise<void>
  loadAllowScripts: () => Promise<void>
  addAllowScript: (pkg: string) => Promise<void>
  removeAllowScript: (pkg: string) => Promise<void>
  clearRecentProjects: () => Promise<void>
  cleanNpmCache: () => Promise<void>
  refreshRecentProjects: () => Promise<void>
}

function triggerOutdatedRefreshIfInWorkbench() {
  const { screen, mode, projectInfo } = useProjectStore.getState()
  if (screen !== "workbench") return
  const pkgStore = usePackageStore.getState()
  if (mode === "global") {
    pkgStore.fetchGlobalOutdated()
  } else if (projectInfo) {
    pkgStore.fetchOutdated()
  }
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  initialized: false,
  theme: getInitialTheme(),
  customRegistry: "",
  systemRegistry: "",
  confirmBeforeUninstall: true,
  defaultSaveExact: false,
  autoExpandTerminal: true,
  recentProjects: [],
  allowScripts: [],
  loadingAllowScripts: false,
  savingRegistry: false,
  cleaningCache: false,

  initSettings: async () => {
    try {
      const cfg = await invoke<PersistedConfig>("get_persisted_config")
      const theme: ThemeId = isValidTheme(cfg.theme) ? cfg.theme : get().theme
      applyThemeToDocument(theme)
      set({
        initialized: true,
        theme,
        customRegistry: cfg.custom_registry ?? "",
        confirmBeforeUninstall: cfg.confirm_before_uninstall ?? true,
        defaultSaveExact: cfg.default_save_exact ?? false,
        autoExpandTerminal: cfg.auto_expand_terminal ?? true,
        recentProjects: cfg.recent_projects ?? [],
      })
    } catch {
      set({ initialized: true })
    }
    await get().refreshSystemRegistry()
  },

  refreshRecentProjects: async () => {
    try {
      const cfg = await invoke<PersistedConfig>("get_persisted_config")
      set({ recentProjects: cfg.recent_projects ?? [] })
    } catch {
      /* silent */
    }
  },

  refreshSystemRegistry: async () => {
    try {
      const reg = await invoke<string>("get_system_registry")
      set({ systemRegistry: reg })
    } catch {
      /* silent */
    }
  },

  setTheme: async (theme) => {
    applyThemeToDocument(theme)
    set({ theme })
    try {
      await invoke("save_preferences", { theme })
    } catch {
      /* local theme still applied */
    }
  },

  cycleTheme: async () => {
    const current = get().theme
    const idx = THEME_ORDER.indexOf(current)
    const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length]
    await get().setTheme(next)
  },

  setCustomRegistry: async (url) => {
    const trimmed = url.trim()
    set({ savingRegistry: true })
    try {
      const saved = await invoke<PersistedConfig>("save_preferences", {
        customRegistry: trimmed,
      })
      set({ customRegistry: saved.custom_registry ?? "" })
      useToastStore
        .getState()
        .push(
          saved.custom_registry
            ? `已切换 npm pilot 目标源为 ${getRegistryHostLabel(saved.custom_registry)}`
            : "已恢复跟随系统环境 npm 源",
          "success"
        )
      triggerOutdatedRefreshIfInWorkbench()
    } catch (err) {
      useToastStore.getState().push(`设置目标源失败: ${String(err)}`, "error")
      throw err
    } finally {
      set({ savingRegistry: false })
    }
  },

  syncSystemRegistry: async (url) => {
    const trimmed = url.trim()
    if (!trimmed) return
    set({ savingRegistry: true })
    try {
      await invoke("set_system_registry", { registry: trimmed })
      set({ systemRegistry: trimmed })
      useToastStore
        .getState()
        .push(`已同步写入系统全局源: ${getRegistryHostLabel(trimmed)}`, "success")
      triggerOutdatedRefreshIfInWorkbench()
    } catch (err) {
      useToastStore.getState().push(`写入系统源失败: ${String(err)}`, "error")
      throw err
    } finally {
      set({ savingRegistry: false })
    }
  },

  updatePreferences: async (patch) => {
    set((s) => ({
      confirmBeforeUninstall: patch.confirmBeforeUninstall ?? s.confirmBeforeUninstall,
      defaultSaveExact: patch.defaultSaveExact ?? s.defaultSaveExact,
      autoExpandTerminal: patch.autoExpandTerminal ?? s.autoExpandTerminal,
    }))
    try {
      await invoke("save_preferences", {
        confirmBeforeUninstall: patch.confirmBeforeUninstall,
        defaultSaveExact: patch.defaultSaveExact,
        autoExpandTerminal: patch.autoExpandTerminal,
      })
    } catch (err) {
      useToastStore.getState().push(`保存偏好失败: ${String(err)}`, "error")
    }
  },

  loadAllowScripts: async () => {
    set({ loadingAllowScripts: true })
    try {
      const raw = await invoke<string>("get_allow_scripts")
      const items = raw
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && s !== "undefined")
      set({ allowScripts: items })
    } catch {
      set({ allowScripts: [] })
    } finally {
      set({ loadingAllowScripts: false })
    }
  },

  addAllowScript: async (pkg) => {
    const trimmed = pkg.trim()
    if (!trimmed) return
    await invoke("add_allow_scripts", { pkg: trimmed })
    await get().loadAllowScripts()
    useToastStore.getState().push(`已将 ${trimmed} 加入安装脚本白名单`, "success")
  },

  removeAllowScript: async (pkg) => {
    const remaining = await invoke<string[]>("remove_allow_scripts", { pkg })
    set({ allowScripts: remaining })
    useToastStore.getState().push(`已从脚本白名单移除 ${pkg}`, "info")
  },

  clearRecentProjects: async () => {
    await invoke("clear_recent_projects")
    set({ recentProjects: [] })
    useToastStore.getState().push("已清空最近打开项目记录", "info")
  },

  cleanNpmCache: async () => {
    set({ cleaningCache: true })
    const terminalStore = useTerminalStore.getState()
    terminalStore.startOperation("npm cache clean --force")
    try {
      await invoke("clean_npm_cache")
      useToastStore.getState().push("npm 缓存已清理", "success")
    } catch (err) {
      terminalStore.pushError(String(err))
      useToastStore.getState().push(`清理缓存失败: ${String(err)}`, "error")
    } finally {
      set({ cleaningCache: false })
    }
  },
}))

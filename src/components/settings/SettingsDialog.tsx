import { useEffect, useState } from "react"
import { useUIStore } from "../../stores/useUIStore"
import { useProjectStore } from "../../stores/useProjectStore"
import { useToastStore } from "../../stores/useToastStore"
import {
  useSettingsStore,
  THEME_ORDER,
  THEME_META,
  REGISTRY_PRESETS,
  getRegistryHostLabel,
} from "../../stores/useSettingsStore"
import type { SettingsTab } from "../../types"
import {
  PaletteIcon,
  ServerIcon,
  ShieldIcon,
  CpuIcon,
  CloseIcon,
  CheckIcon,
  RefreshIcon,
  CopyIcon,
  TrashIcon,
  PlusIcon,
} from "../common/Icons"

const TABS: { id: SettingsTab; label: string; icon: typeof PaletteIcon }[] = [
  { id: "appearance", label: "外观与主题", icon: PaletteIcon },
  { id: "registry", label: "npm 目标源", icon: ServerIcon },
  { id: "security", label: "安全与偏好", icon: ShieldIcon },
  { id: "environment", label: "环境与维护", icon: CpuIcon },
]

function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  description: string
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3 border-b border-border-0 last:border-b-0">
      <div className="min-w-0">
        <div className="text-sm font-medium text-text-primary">{label}</div>
        <div className="text-xs text-text-tertiary mt-0.5">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-150 cursor-pointer ${
          checked
            ? "bg-brand border-brand"
            : "bg-paper-3 border-border-1"
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform duration-150 ${
            checked ? "translate-x-4.5" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  )
}

export function SettingsDialog() {
  const closeOverlay = useUIStore((s) => s.closeOverlay)
  const settingsTab = useUIStore((s) => s.settingsTab)
  const setSettingsTab = useUIStore((s) => s.setSettingsTab)

  const env = useProjectStore((s) => s.env)
  const detectEnv = useProjectStore((s) => s.detectEnv)
  const pushToast = useToastStore((s) => s.push)

  const theme = useSettingsStore((s) => s.theme)
  const customRegistry = useSettingsStore((s) => s.customRegistry)
  const systemRegistry = useSettingsStore((s) => s.systemRegistry)
  const confirmBeforeUninstall = useSettingsStore((s) => s.confirmBeforeUninstall)
  const defaultSaveExact = useSettingsStore((s) => s.defaultSaveExact)
  const autoExpandTerminal = useSettingsStore((s) => s.autoExpandTerminal)
  const recentProjects = useSettingsStore((s) => s.recentProjects)
  const allowScripts = useSettingsStore((s) => s.allowScripts)
  const loadingAllowScripts = useSettingsStore((s) => s.loadingAllowScripts)
  const savingRegistry = useSettingsStore((s) => s.savingRegistry)
  const cleaningCache = useSettingsStore((s) => s.cleaningCache)

  const setTheme = useSettingsStore((s) => s.setTheme)
  const setCustomRegistry = useSettingsStore((s) => s.setCustomRegistry)
  const syncSystemRegistry = useSettingsStore((s) => s.syncSystemRegistry)
  const refreshSystemRegistry = useSettingsStore((s) => s.refreshSystemRegistry)
  const updatePreferences = useSettingsStore((s) => s.updatePreferences)
  const loadAllowScripts = useSettingsStore((s) => s.loadAllowScripts)
  const addAllowScript = useSettingsStore((s) => s.addAllowScript)
  const removeAllowScript = useSettingsStore((s) => s.removeAllowScript)
  const clearRecentProjects = useSettingsStore((s) => s.clearRecentProjects)
  const cleanNpmCache = useSettingsStore((s) => s.cleanNpmCache)

  const [customUrlInput, setCustomUrlInput] = useState(customRegistry)
  const [registryError, setRegistryError] = useState<string | null>(null)
  const [newScriptPkg, setNewScriptPkg] = useState("")
  const [scriptError, setScriptError] = useState<string | null>(null)
  const [recheckingEnv, setRecheckingEnv] = useState(false)

  useEffect(() => {
    setCustomUrlInput(customRegistry)
  }, [customRegistry])

  useEffect(() => {
    if (settingsTab === "registry") {
      refreshSystemRegistry()
    } else if (settingsTab === "security") {
      loadAllowScripts()
    }
  }, [settingsTab, refreshSystemRegistry, loadAllowScripts])

  const effectiveRegistry = customRegistry || systemRegistry || "https://registry.npmjs.org/"
  const matchedPreset = REGISTRY_PRESETS.find((p) => p.url === customRegistry)

  const handleApplyCustomUrl = async () => {
    setRegistryError(null)
    const trimmed = customUrlInput.trim()
    if (trimmed && !/^https?:\/\/[^\s]+$/.test(trimmed)) {
      setRegistryError("请输入以 http:// 或 https:// 开头的合法源地址")
      return
    }
    try {
      await setCustomRegistry(trimmed)
    } catch (err) {
      setRegistryError(String(err))
    }
  }

  const handleSyncToSystem = async () => {
    const target = (customUrlInput.trim() || effectiveRegistry).trim()
    if (!target) return
    setRegistryError(null)
    try {
      await syncSystemRegistry(target)
    } catch (err) {
      setRegistryError(String(err))
    }
  }

  const handleAddAllowScript = async () => {
    const pkg = newScriptPkg.trim()
    if (!pkg) return
    setScriptError(null)
    try {
      await addAllowScript(pkg)
      setNewScriptPkg("")
    } catch (err) {
      setScriptError(String(err))
    }
  }

  const handleCopy = async (label: string, value: string) => {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      pushToast(`已复制 ${label}`, "info")
    } catch {
      pushToast("复制失败", "error")
    }
  }

  const handleRecheckEnv = async () => {
    setRecheckingEnv(true)
    try {
      await detectEnv()
      await refreshSystemRegistry()
      pushToast("环境检测已完成", "success")
    } finally {
      setRecheckingEnv(false)
    }
  }

  return (
    <>
      <div
        className="fixed inset-0 z-40 backdrop-blur-[2px]"
        style={{ background: "var(--t-overlay)" }}
        onClick={closeOverlay}
      />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div
          className="pointer-events-auto w-full max-w-3xl h-[min(600px,86vh)] bg-paper-0 border border-border-1 rounded-2xl overflow-hidden flex flex-col"
          style={{ boxShadow: "var(--t-shadow-elevated)" }}
          role="dialog"
          aria-label="设置中心"
        >
          {/* Header */}
          <div className="h-12 px-5 border-b border-border-0 bg-paper-1 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-text-primary">设置中心</span>
              <span className="text-xs text-text-quaternary font-mono">⌘,</span>
            </div>
            <button
              onClick={closeOverlay}
              aria-label="关闭设置"
              className="p-1.5 rounded-lg text-text-tertiary hover:text-text-primary hover:bg-paper-2 transition-colors"
            >
              <CloseIcon size={15} />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 min-h-0 flex">
            {/* Left Nav */}
            <nav className="w-44 shrink-0 border-r border-border-0 bg-paper-1 p-2.5 space-y-1">
              {TABS.map((tab) => {
                const Icon = tab.icon
                const active = settingsTab === tab.id
                return (
                  <button
                    key={tab.id}
                    onClick={() => setSettingsTab(tab.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors text-left ${
                      active
                        ? "bg-brand-surface text-brand border border-brand-border/60"
                        : "text-text-secondary hover:text-text-primary hover:bg-paper-2 border border-transparent"
                    }`}
                  >
                    <Icon size={15} />
                    <span>{tab.label}</span>
                  </button>
                )
              })}
            </nav>

            {/* Right Content */}
            <div className="flex-1 min-w-0 overflow-y-auto p-5 space-y-5">
              {/* TAB 1: Appearance */}
              {settingsTab === "appearance" && (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-text-primary">界面主题</h3>
                    <p className="text-xs text-text-tertiary mt-1">
                      内置三套主题，选择后立即生效并自动记忆；也可以在顶栏点击调色盘图标一键轮换。
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {THEME_ORDER.map((id) => {
                      const meta = THEME_META[id]
                      const selected = theme === id
                      return (
                        <button
                          key={id}
                          onClick={() => setTheme(id)}
                          className={`group text-left rounded-xl p-3 border transition-all duration-150 ${
                            selected
                              ? "border-brand bg-brand-surface/50 ring-1 ring-brand/40"
                              : "border-border-0 bg-paper-1 hover:border-border-1"
                          }`}
                        >
                          {/* Mini UI preview swatch */}
                          <div
                            className="h-20 rounded-lg border overflow-hidden flex mb-3"
                            style={{ background: meta.preview.bg, borderColor: "rgba(128,128,128,0.22)" }}
                          >
                            <div
                              className="w-1/3 p-1.5 flex flex-col gap-1 border-r"
                              style={{ background: meta.preview.sidebar, borderColor: "rgba(128,128,128,0.18)" }}
                            >
                              <div className="h-1.5 w-8 rounded-full" style={{ background: meta.preview.brand }} />
                              <div className="h-1.5 w-6 rounded-full opacity-35" style={{ background: meta.preview.text }} />
                              <div className="h-1.5 w-7 rounded-full opacity-25" style={{ background: meta.preview.text }} />
                            </div>
                            <div className="flex-1 p-2 flex flex-col justify-between">
                              <div className="flex items-center justify-between">
                                <div className="h-1.5 w-10 rounded-full opacity-60" style={{ background: meta.preview.text }} />
                                <div className="h-2.5 w-6 rounded" style={{ background: meta.preview.brand }} />
                              </div>
                              <div className="space-y-1.5">
                                <div className="flex items-center gap-1.5">
                                  <div className="h-1.5 flex-1 rounded-full opacity-30" style={{ background: meta.preview.text }} />
                                  <div className="h-1.5 w-5 rounded-full" style={{ background: meta.preview.accent }} />
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <div className="h-1.5 flex-1 rounded-full opacity-20" style={{ background: meta.preview.text }} />
                                  <div className="h-1.5 w-4 rounded-full opacity-30" style={{ background: meta.preview.text }} />
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-text-primary">{meta.name}</span>
                            {selected && (
                              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-brand text-brand-fg">
                                <CheckIcon size={11} />
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-text-tertiary mt-0.5">{meta.subtitle}</p>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* TAB 2: Registry */}
              {settingsTab === "registry" && (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-text-primary">npm 目标源（Registry）</h3>
                    <p className="text-xs text-text-tertiary mt-1">
                      默认跟随本机环境配置。在此切换源仅对 npm pilot 的版本检查与安装命令注入{" "}
                      <code className="font-mono text-text-secondary bg-paper-2 px-1 py-0.5 rounded">--registry</code>，不污染系统{" "}
                      <code className="font-mono text-text-secondary bg-paper-2 px-1 py-0.5 rounded">.npmrc</code>。
                    </p>
                  </div>

                  {/* Current effective summary */}
                  <div className="rounded-xl border border-border-0 bg-paper-1 p-3.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-text-tertiary">当前生效目标源</span>
                      <span className="font-mono text-accent font-medium truncate max-w-[340px]">
                        {effectiveRegistry}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-text-tertiary">系统环境默认源 (.npmrc)</span>
                      <span className="font-mono text-text-secondary truncate max-w-[340px]">
                        {systemRegistry || "检测中..."}
                      </span>
                    </div>
                  </div>

                  {/* Preset list */}
                  <div className="space-y-2">
                    {REGISTRY_PRESETS.map((preset) => {
                      const active = customRegistry === preset.url
                      return (
                        <button
                          key={preset.id}
                          disabled={savingRegistry}
                          onClick={() => {
                            setRegistryError(null)
                            setCustomUrlInput(preset.url)
                            setCustomRegistry(preset.url).catch(() => {})
                          }}
                          className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-all ${
                            active
                              ? "border-brand bg-brand-surface/50"
                              : "border-border-0 bg-paper-1 hover:border-border-1"
                          } disabled:opacity-50`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium text-text-primary">{preset.label}</span>
                              {preset.url === "" && systemRegistry && (
                                <span className="text-[11px] font-mono text-text-tertiary truncate">
                                  ({getRegistryHostLabel(systemRegistry)})
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-text-tertiary mt-0.5 truncate">
                              {preset.url || preset.description}
                            </div>
                          </div>
                          <div
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                              active ? "border-brand bg-brand text-brand-fg" : "border-border-1"
                            }`}
                          >
                            {active && <CheckIcon size={10} />}
                          </div>
                        </button>
                      )
                    })}
                  </div>

                  {/* Custom URL input */}
                  <div className="rounded-xl border border-border-0 bg-paper-1 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-text-primary">
                        自定义私有源 URL {!matchedPreset && customRegistry ? "(当前使用)" : ""}
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={customUrlInput}
                        onChange={(e) => setCustomUrlInput(e.target.value)}
                        placeholder="https://registry.npmjs.org/"
                        className="flex-1 bg-paper-0 border border-border-0 rounded-lg px-3 py-1.5 text-xs font-mono text-text-primary placeholder-text-quaternary focus:outline-none focus:border-brand"
                      />
                      <button
                        onClick={handleApplyCustomUrl}
                        disabled={savingRegistry}
                        className="px-3 py-1.5 text-xs font-medium rounded-lg bg-brand hover:bg-brand-hover text-brand-fg whitespace-nowrap disabled:opacity-50 transition-colors"
                      >
                        应用到本软件
                      </button>
                    </div>
                    {registryError && (
                      <p className="text-xs text-danger">{registryError}</p>
                    )}
                    <div className="pt-2 border-t border-border-0 flex items-center justify-between gap-3">
                      <span className="text-[11px] text-text-tertiary">
                        需要将当前选定源同时写入本机全局 npm 配置？
                      </span>
                      <button
                        onClick={handleSyncToSystem}
                        disabled={savingRegistry}
                        className="px-2.5 py-1 text-xs rounded-lg border border-border-1 text-text-secondary hover:text-text-primary hover:bg-paper-2 whitespace-nowrap disabled:opacity-50 transition-colors"
                      >
                        同步写入系统 .npmrc
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Security & Preferences */}
              {settingsTab === "security" && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-sm font-semibold text-text-primary">交互偏好</h3>
                    <div className="mt-2 rounded-xl border border-border-0 bg-paper-1 px-4">
                      <ToggleSwitch
                        checked={confirmBeforeUninstall}
                        onChange={(v) => updatePreferences({ confirmBeforeUninstall: v })}
                        label="卸载依赖前弹出二次确认"
                        description="开启后点击垃圾桶或批量卸载会先弹出确认框，防止误删"
                      />
                      <ToggleSwitch
                        checked={defaultSaveExact}
                        onChange={(v) => updatePreferences({ defaultSaveExact: v })}
                        label="安装新包默认锁定精确版本 (--save-exact)"
                        description="本地项目安装新包时自动勾选精确版本，不写入 ^ 范围符"
                      />
                      <ToggleSwitch
                        checked={autoExpandTerminal}
                        onChange={(v) => updatePreferences({ autoExpandTerminal: v })}
                        label="执行命令时自动展开底部终端"
                        description="安装、升级、卸载或清缓存时自动拉起实时 npm 日志抽屉"
                      />
                    </div>
                  </div>

                  {/* allow-scripts whitelist */}
                  <div className="space-y-2.5">
                    <div>
                      <h3 className="text-sm font-semibold text-text-primary">安装脚本白名单 (allow-scripts)</h3>
                      <p className="text-xs text-text-tertiary mt-1">
                        管理用户级 <code className="font-mono text-text-secondary bg-paper-2 px-1 py-0.5 rounded">npm config allow-scripts</code> 中已放行的包名。
                      </p>
                    </div>

                    <div className="rounded-xl border border-border-0 bg-paper-1 p-3.5 space-y-3">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newScriptPkg}
                          onChange={(e) => setNewScriptPkg(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleAddAllowScript()
                          }}
                          placeholder="输入包名，如 esbuild 或 @scope/pkg"
                          className="flex-1 bg-paper-0 border border-border-0 rounded-lg px-3 py-1.5 text-xs font-mono text-text-primary placeholder-text-quaternary focus:outline-none focus:border-brand"
                        />
                        <button
                          onClick={handleAddAllowScript}
                          disabled={!newScriptPkg.trim()}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-brand hover:bg-brand-hover text-brand-fg disabled:opacity-40 transition-colors whitespace-nowrap"
                        >
                          <PlusIcon size={13} />
                          添加
                        </button>
                      </div>
                      {scriptError && <p className="text-xs text-danger">{scriptError}</p>}

                      {loadingAllowScripts ? (
                        <div className="text-xs text-text-tertiary py-2">正在读取白名单...</div>
                      ) : allowScripts.length === 0 ? (
                        <div className="text-xs text-text-quaternary py-2">暂无已放行的安装脚本包</div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {allowScripts.map((pkg) => (
                            <span
                              key={pkg}
                              className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg bg-paper-2 border border-border-0 text-xs font-mono text-text-primary"
                            >
                              {pkg}
                              <button
                                onClick={() => removeAllowScript(pkg)}
                                title={`移除 ${pkg}`}
                                className="p-0.5 rounded text-text-tertiary hover:text-danger hover:bg-danger-surface transition-colors"
                              >
                                <CloseIcon size={12} />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: Environment & Maintenance */}
              {settingsTab === "environment" && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-text-primary">运行环境诊断</h3>
                      <p className="text-xs text-text-tertiary mt-1">
                        当前检测到的本机 Node.js、npm 可执行路径与全局安装目录。
                      </p>
                    </div>
                    <button
                      onClick={handleRecheckEnv}
                      disabled={recheckingEnv}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-border-1 bg-paper-1 text-text-secondary hover:text-text-primary hover:bg-paper-2 disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      <RefreshIcon size={13} className={recheckingEnv ? "animate-spin" : ""} />
                      重新检测
                    </button>
                  </div>

                  <div className="rounded-xl border border-border-0 bg-paper-1 divide-y divide-border-0 text-xs">
                    {[
                      { label: "Node.js 版本", value: env?.node_version ? `v${env.node_version}` : "未检测到", copyable: false },
                      { label: "npm 版本", value: env?.npm_version ? `v${env.npm_version}` : "未检测到", copyable: false },
                      { label: "版本管理器", value: env?.version_manager && env.version_manager !== "none" ? env.version_manager : "未检测到 (PATH)", copyable: false },
                      { label: "Node 路径", value: env?.node_path || "—", copyable: !!env?.node_path },
                      { label: "npm 路径", value: env?.npm_path || "—", copyable: !!env?.npm_path },
                      {
                        label: "全局目录 (prefix)",
                        value: env?.global_prefix || "—",
                        copyable: !!env?.global_prefix,
                        badge: env?.global_prefix
                          ? env.global_prefix_writable
                            ? { text: "可写", ok: true }
                            : { text: "只读", ok: false }
                          : undefined,
                      },
                    ].map((row) => (
                      <div key={row.label} className="flex items-center justify-between gap-3 px-4 py-2.5">
                        <span className="text-text-tertiary shrink-0">{row.label}</span>
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-text-primary truncate">{row.value}</span>
                          {row.badge && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0 ${
                                row.badge.ok
                                  ? "bg-accent-surface text-accent border border-accent-border/40"
                                  : "bg-danger-surface text-danger border border-danger-border/40"
                              }`}
                            >
                              {row.badge.text}
                            </span>
                          )}
                          {row.copyable && (
                            <button
                              onClick={() => handleCopy(row.label, row.value)}
                              title={`复制${row.label}`}
                              className="p-1 rounded text-text-tertiary hover:text-text-primary hover:bg-paper-2 transition-colors shrink-0"
                            >
                              <CopyIcon size={12} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Maintenance actions */}
                  <div>
                    <h3 className="text-sm font-semibold text-text-primary mb-2.5">维护操作</h3>
                    <div className="rounded-xl border border-border-0 bg-paper-1 divide-y divide-border-0">
                      <div className="flex items-center justify-between gap-4 px-4 py-3">
                        <div>
                          <div className="text-xs font-medium text-text-primary">清理 npm 缓存</div>
                          <div className="text-[11px] text-text-tertiary mt-0.5">
                            执行 <code className="font-mono">npm cache clean --force</code> 释放磁盘空间并解决包校验异常
                          </div>
                        </div>
                        <button
                          onClick={cleanNpmCache}
                          disabled={cleaningCache}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-border-1 bg-paper-2 hover:bg-paper-3 text-text-primary disabled:opacity-50 transition-colors whitespace-nowrap"
                        >
                          <TrashIcon size={13} />
                          {cleaningCache ? "清理中..." : "清理缓存"}
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-4 px-4 py-3">
                        <div>
                          <div className="text-xs font-medium text-text-primary">最近打开的项目记录</div>
                          <div className="text-[11px] text-text-tertiary mt-0.5">
                            当前共记录 {recentProjects.length} 个最近项目
                          </div>
                        </div>
                        <button
                          onClick={clearRecentProjects}
                          disabled={recentProjects.length === 0}
                          className="px-3 py-1.5 text-xs rounded-lg border border-border-1 text-text-secondary hover:text-danger hover:border-danger-border hover:bg-danger-surface disabled:opacity-35 transition-colors whitespace-nowrap"
                        >
                          清空记录
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

import { useRef, useEffect, useCallback } from "react"
import { useTerminalStore } from "../../stores/useTerminalStore"
import { useProjectStore } from "../../stores/useProjectStore"
import { TerminalIcon, ChevronDownIcon, ChevronRightIcon } from "../common/Icons"

const LEVEL_STYLES: Record<string, string> = {
  cmd: "text-brand font-medium",
  stdout: "text-text-secondary",
  stderr: "text-danger",
  status: "text-accent",
}

function LogLine({ line }: { line: { id: number; text: string; level: string; timestamp: number } }) {
  const time = new Date(line.timestamp).toLocaleTimeString("zh-CN", { hour12: false })
  return (
    <div className={`flex gap-2.5 px-4 py-0.5 font-mono text-xs leading-5 ${LEVEL_STYLES[line.level] || "text-text-secondary"}`}>
      <span className="shrink-0 text-text-quaternary select-none tabular-nums">{time}</span>
      <span className="whitespace-pre-wrap break-all">{line.text}</span>
    </div>
  )
}

export function TerminalDrawer() {
  const lines = useTerminalStore((s) => s.lines)
  const expanded = useTerminalStore((s) => s.expanded)
  const running = useTerminalStore((s) => s.running)
  const autoScroll = useTerminalStore((s) => s.autoScroll)
  const toggleExpanded = useTerminalStore((s) => s.toggleExpanded)
  const setAutoScroll = useTerminalStore((s) => s.setAutoScroll)
  const clear = useTerminalStore((s) => s.clear)
  const env = useProjectStore((s) => s.env)

  const scrollRef = useRef<HTMLDivElement>(null)
  const userScrolledUp = useRef(false)

  useEffect(() => {
    if (!autoScroll || !scrollRef.current) return
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [lines, autoScroll])

  const handleScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 30
    if (!atBottom && !userScrolledUp.current) {
      userScrolledUp.current = true
      setAutoScroll(false)
    } else if (atBottom && userScrolledUp.current) {
      userScrolledUp.current = false
      setAutoScroll(true)
    }
  }, [setAutoScroll])

  const truncated = lines.length > 0 && lines[0].id !== 1

  if (!expanded) {
    return (
      <div
        onClick={toggleExpanded}
        className="h-8 shrink-0 flex items-center gap-2 px-4 bg-paper-1 border-t border-border-0 cursor-pointer text-xs text-text-tertiary hover:text-text-secondary transition-colors select-none"
      >
        <ChevronRightIcon size={13} />
        <TerminalIcon size={13} />
        <span className="font-medium">终端输出</span>
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            running ? "bg-brand animate-pulse" : "bg-accent"
          }`}
        />
        <span className="text-[11px] text-text-quaternary">
          {running ? "执行中..." : lines.length > 0 ? `${lines.length} 行日志` : "就绪"}
        </span>
        {env && (
          <div className="ml-auto flex items-center gap-3 font-mono text-[11px] text-text-quaternary">
            <span>Node v{env.node_version || "N/A"}</span>
            <span>npm v{env.npm_version || "N/A"}</span>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="relative shrink-0 flex flex-col bg-paper-0 border-t border-border-0" style={{ height: 210 }}>
      {/* Header */}
      <div className="flex items-center gap-2 px-4 h-8 shrink-0 bg-paper-1 border-b border-border-0 select-none">
        <button
          onClick={toggleExpanded}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary hover:text-text-primary transition-colors"
        >
          <ChevronDownIcon size={13} />
          <TerminalIcon size={13} />
          <span>终端输出</span>
        </button>
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            running ? "bg-brand animate-pulse" : "bg-accent"
          }`}
        />
        <span className="ml-auto text-[11px] text-text-quaternary font-mono">{lines.length} 行</span>
        <button
          onClick={clear}
          className="px-2 py-0.5 rounded text-xs text-text-tertiary hover:text-text-primary hover:bg-paper-2 transition-colors"
        >
          清空
        </button>
      </div>

      {/* Log viewport */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto bg-paper-0 py-1.5"
      >
        {truncated && (
          <div className="px-4 py-1 text-center text-[11px] text-text-quaternary">
            早期日志已截断（仅保留最近 2000 行）
          </div>
        )}
        {lines.length === 0 ? (
          <div className="px-4 py-6 text-center text-xs text-text-quaternary font-mono">
            暂无输出日志
          </div>
        ) : (
          lines.map((line) => <LogLine key={line.id} line={line} />)
        )}
      </div>

      {/* Scroll to bottom button */}
      {!autoScroll && (
        <button
          onClick={() => {
            if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
            setAutoScroll(true)
          }}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-paper-2 border border-border-1 px-3 py-1 text-[11px] text-text-primary shadow-md hover:bg-paper-3 transition-colors"
        >
          ↓ 回到底部
        </button>
      )}
    </div>
  )
}

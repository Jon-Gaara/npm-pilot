import { Spinner } from "../common/Spinner"
import { CheckIcon, TrashIcon } from "../common/Icons"
import { isMajorUpgrade, isNewerVersion } from "../../utils/semver"

interface PackageRowProps {
  name: string
  current: string
  wanted?: string
  latest?: string
  busy: boolean
  hasUpdate: boolean
  selected: boolean
  onToggle: () => void
  onUpgrade: (target: "wanted" | "latest") => void
  onUninstall: () => void
}

export function PackageRow({
  name,
  current,
  wanted,
  latest,
  busy,
  hasUpdate,
  selected,
  onToggle,
  onUpgrade,
  onUninstall,
}: PackageRowProps) {
  const canUpgradeWanted = isNewerVersion(current, wanted)
  const canUpgradeLatest = isNewerVersion(current, latest)
  const hasMajor =
    hasUpdate &&
    Boolean(
      (canUpgradeLatest && latest && isMajorUpgrade(current, latest)) ||
      (canUpgradeWanted && wanted && isMajorUpgrade(current, wanted))
    )

  return (
    <tr
      className={`border-b border-border-0/70 hover:bg-paper-1/80 transition-colors duration-100 group ${
        busy ? "opacity-60 pointer-events-none" : ""
      } ${selected ? "bg-brand-surface/35" : ""}`}
    >
      <td className="pl-4 pr-2 py-3">
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          aria-label={`选择 ${name}`}
          className={`accent-brand rounded-sm cursor-pointer transition-opacity ${
            selected ? "opacity-100" : "opacity-45 group-hover:opacity-100"
          }`}
        />
      </td>
      <td className="px-3 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[13px] text-text-primary font-medium truncate">{name}</span>
          {hasMajor && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded font-mono text-[10px] font-medium bg-warn-surface text-warn border border-warn-border/50 shrink-0">
              major
            </span>
          )}
          {hasUpdate && !hasMajor && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-accent-surface text-accent border border-accent-border/50 shrink-0">
              有新版本
            </span>
          )}
        </div>
      </td>
      <td className="px-3 py-3 whitespace-nowrap">
        <span className="font-mono text-xs text-text-secondary">{current}</span>
      </td>
      <td className="px-3 py-3 whitespace-nowrap">
        {busy ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-text-tertiary">
            <Spinner size={12} className="text-brand" />
            处理中…
          </span>
        ) : hasUpdate && (canUpgradeWanted || canUpgradeLatest) ? (
          <div className="flex items-center gap-1.5 font-mono text-xs">
            {canUpgradeWanted && wanted && (
              <span className="text-accent font-medium">{wanted}</span>
            )}
            {canUpgradeWanted && canUpgradeLatest && wanted !== latest && (
              <span className="text-text-quaternary">→</span>
            )}
            {canUpgradeLatest && latest && (!canUpgradeWanted || wanted !== latest) && (
              <span className="text-warn font-medium">{latest}</span>
            )}
          </div>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs text-text-tertiary">
            <CheckIcon size={12} className="text-accent" />
            最新
          </span>
        )}
      </td>
      <td className="pl-3 pr-4 py-3 whitespace-nowrap">
        <div className="flex items-center justify-end gap-1.5">
          {hasUpdate ? (
            <>
              {canUpgradeWanted && (
                <button
                  onClick={() => onUpgrade("wanted")}
                  disabled={busy}
                  className="px-2.5 py-1 text-xs font-medium rounded-md bg-accent-surface text-accent hover:bg-accent-dim hover:text-white border border-accent-border/50 disabled:opacity-25 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                >
                  升级
                </button>
              )}
              {canUpgradeLatest && (!canUpgradeWanted || wanted !== latest) && (
                <button
                  onClick={() => onUpgrade("latest")}
                  disabled={busy}
                  className="px-2.5 py-1 text-xs font-medium rounded-md bg-warn-surface text-warn hover:bg-warn-dim hover:text-white border border-warn-border/50 disabled:opacity-25 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                >
                  最新
                </button>
              )}
            </>
          ) : null}
          <button
            onClick={onUninstall}
            disabled={busy}
            title={`卸载 ${name}`}
            aria-label={`卸载 ${name}`}
            className="p-1.5 rounded-md text-text-tertiary hover:text-danger hover:bg-danger-surface disabled:opacity-25 transition-colors"
          >
            <TrashIcon size={14} />
          </button>
        </div>
      </td>
    </tr>
  )
}

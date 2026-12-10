interface ParsedSemver {
  major: number
  minor: number
  patch: number
  prerelease: string[]
}

function parseSemver(version?: string): ParsedSemver | null {
  if (!version) return null
  const cleaned = version.trim().replace(/^v/i, "").split("+")[0]
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(cleaned)
  if (!match) return null
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split(".") : [],
  }
}

/**
 * 比较两个语义化版本号 a 和 b：
 * - a > b 返回 1
 * - a < b 返回 -1
 * - a === b 返回 0
 * - 任一版本无法解析时返回 null
 */
export function compareSemver(a?: string, b?: string): number | null {
  const pa = parseSemver(a)
  const pb = parseSemver(b)
  if (!pa || !pb) return null

  if (pa.major !== pb.major) return pa.major > pb.major ? 1 : -1
  if (pa.minor !== pb.minor) return pa.minor > pb.minor ? 1 : -1
  if (pa.patch !== pb.patch) return pa.patch > pb.patch ? 1 : -1

  if (pa.prerelease.length === 0 && pb.prerelease.length === 0) return 0
  if (pa.prerelease.length === 0) return 1
  if (pb.prerelease.length === 0) return -1

  const len = Math.max(pa.prerelease.length, pb.prerelease.length)
  for (let i = 0; i < len; i++) {
    const idA = pa.prerelease[i]
    const idB = pb.prerelease[i]
    if (idA === undefined) return -1
    if (idB === undefined) return 1
    if (idA === idB) continue

    const numA = /^\d+$/.test(idA) ? Number(idA) : null
    const numB = /^\d+$/.test(idB) ? Number(idB) : null
    if (numA !== null && numB !== null) {
      return numA > numB ? 1 : -1
    }
    if (numA !== null) return -1
    if (numB !== null) return 1
    return idA > idB ? 1 : -1
  }

  return 0
}

/**
 * 判断 candidate 是否严格高于 current（即确实存在可升级的新版本）。
 */
export function isNewerVersion(current?: string, candidate?: string): boolean {
  const cmp = compareSemver(candidate, current)
  return cmp !== null && cmp > 0
}

/**
 * 判断从 current 升级到 latest 是否为 major 升级。
 * 语义：主版本号增大即为 major（如 4.x → 5.x）。
 * 任一版本号无法解析时返回 false。
 */
export function isMajorUpgrade(current: string, latest: string): boolean {
  const pa = parseSemver(current)
  const pb = parseSemver(latest)
  if (!pa || !pb) return false
  return pb.major > pa.major
}

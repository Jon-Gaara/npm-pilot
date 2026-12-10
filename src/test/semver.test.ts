import { describe, it, expect } from "vitest"
import { compareSemver, isNewerVersion, isMajorUpgrade } from "../utils/semver"

describe("compareSemver & isNewerVersion", () => {
  it("detects when installed version is already newer than registry version (3.8.55 vs 3.8.54)", () => {
    expect(compareSemver("3.8.54", "3.8.55")).toBe(-1)
    expect(isNewerVersion("3.8.55", "3.8.54")).toBe(false)
    expect(isNewerVersion("3.8.54", "3.8.55")).toBe(true)
  })

  it("returns false when versions are equal", () => {
    expect(compareSemver("3.8.55", "3.8.55")).toBe(0)
    expect(isNewerVersion("3.8.55", "3.8.55")).toBe(false)
  })

  it("compares major, minor, patch numerically (not lexicographically)", () => {
    expect(isNewerVersion("1.9.0", "1.10.0")).toBe(true)
    expect(isNewerVersion("1.10.0", "1.9.0")).toBe(false)
    expect(isNewerVersion("3.8.9", "3.8.54")).toBe(true)
  })

  it("handles prerelease tags according to SemVer 2.0", () => {
    expect(isNewerVersion("1.0.0-beta.1", "1.0.0")).toBe(true)
    expect(isNewerVersion("1.0.0", "1.0.0-beta.1")).toBe(false)
    expect(isNewerVersion("1.0.0-beta.2", "1.0.0-beta.10")).toBe(true)
    expect(isNewerVersion("1.0.0-alpha.1", "1.0.0-beta.1")).toBe(true)
  })

  it("handles leading v and build metadata, and returns false for invalid versions", () => {
    expect(isNewerVersion("v1.2.3+20260101", "v1.2.4+20260102")).toBe(true)
    expect(isNewerVersion("3.8.55", "?")).toBe(false)
    expect(isNewerVersion("?", "3.8.55")).toBe(false)
    expect(isNewerVersion("3.8.55", undefined)).toBe(false)
  })
})

describe("isMajorUpgrade", () => {
  it("4.x -> 5.x is a major upgrade", () => {
    expect(isMajorUpgrade("4.18.2", "5.0.0")).toBe(true)
  })

  it("4.x -> 6.x is a major upgrade", () => {
    expect(isMajorUpgrade("4.0.0", "6.1.0")).toBe(true)
  })

  it("4.x -> 4.x is NOT a major upgrade (minor/patch)", () => {
    expect(isMajorUpgrade("4.18.2", "4.21.0")).toBe(false)
  })

  it("4.x -> 5.x where current major is higher is not a major upgrade", () => {
    expect(isMajorUpgrade("6.0.0", "5.0.0")).toBe(false)
  })

  it("returns false when versions are not parseable", () => {
    expect(isMajorUpgrade("unknown", "5.0.0")).toBe(false)
    expect(isMajorUpgrade("4.0.0", "unknown")).toBe(false)
    expect(isMajorUpgrade("", "")).toBe(false)
  })
})

/**
 * Deterministic multi-fund comparison over already-computed snapshots:
 * a common date cutoff, one aligned lookback window, and top-holding overlap.
 * Pure functions; the tool writes the sealed comparison artifacts around them.
 * @module dsh-fund-research/comparison
 */

import type { FundSnapshot, NavPoint } from './model.ts'
import { headlineOf, type FundHeadline } from './headline.ts'
import { CALENDAR_DAYS_PER_YEAR, dateOf, round4, windowMetrics } from './metrics/performance.ts'

/** Supported aligned comparison windows. */
export type ComparisonWindowKey = '1y' | '3y' | 'all'

/** One aligned window definition. */
export interface ComparisonWindowSpec {
  key: ComparisonWindowKey
  label: string
  /** Calendar-day lookback from the common end; `null` means full history. */
  lookbackDays: number | null
}

/** The three aligned windows exposed by `fund_compare`. */
export const COMPARISON_WINDOWS: Record<ComparisonWindowKey, ComparisonWindowSpec> = {
  '1y': { key: '1y', label: '近1年', lookbackDays: CALENDAR_DAYS_PER_YEAR },
  '3y': { key: '3y', label: '近3年', lookbackDays: 3 * CALENDAR_DAYS_PER_YEAR },
  all: { key: 'all', label: '成立以来', lookbackDays: null },
}

/** One compact aligned-window result. */
export interface ComparisonWindow {
  label: string
  start: string
  end: string
  days: number
  periodReturnPct: number
  annualizedReturnPct: number
  volatilityPct: number
  maxDrawdownPct: number
  sharpe: number
}

/** One fund row in the comparison. */
export interface ComparisonFundRow {
  code: string
  name: string
  headline: FundHeadline
  /** Aligned-window metrics; `null` when the fund has fewer than two points in the common window. */
  window: ComparisonWindow | null
  gaps: string[]
}

/** One stock held by at least two funds in the compared top-10 sets. */
export interface CommonHolding {
  code: string
  name: string
  /** Number of compared funds holding the stock in their top-10. */
  funds: number
  /** Sum of the per-fund top-holding NAV weights (percentage points). */
  combinedNavPct: number
  /** Per-fund top-holding weights. */
  perFund: Array<{ code: string, navPct: number }>
}

/** Pure comparison result. */
export interface ComparisonResult {
  commonEnd: number
  commonEndDate: string
  window: ComparisonWindowSpec
  rows: ComparisonFundRow[]
  commonHoldings: CommonHolding[]
  /** Alignment gaps (for example a fund without two points in the common window). */
  gaps: string[]
}

/**
 * The earliest latest-NAV instant among snapshots: the common comparison end.
 * @param snapshots - snapshots with non-empty NAV series.
 * @returns the common end instant.
 */
export function commonNavEnd(snapshots: readonly FundSnapshot[]): number {
  const ends = snapshots.map(snapshot => snapshot.raw.navTrend.at(-1)?.t)
  if (ends.some(end => end === undefined)) throw new Error('comparison snapshot has an empty NAV series')
  return Math.min(...ends.filter((end): end is number => end !== undefined))
}

/**
 * NAV points of one snapshot inside a common aligned window.
 * @param snapshot - the fund snapshot.
 * @param commonEnd - common end instant.
 * @param window - aligned window definition.
 * @returns points on or before the common end and inside the lookback.
 */
export function alignedNavPoints(snapshot: FundSnapshot, commonEnd: number, window: ComparisonWindowSpec): NavPoint[] {
  const lookbackMs = window.lookbackDays === null ? null : window.lookbackDays * 86_400_000
  return snapshot.raw.navTrend.filter(point =>
    point.t <= commonEnd && (lookbackMs === null || point.t >= commonEnd - lookbackMs))
}

/** Compact a full window metric for the comparison/portfolio output. */
export function compactComparisonWindow(metric: ReturnType<typeof windowMetrics>): ComparisonWindow {
  return {
    label: metric.label,
    start: metric.start,
    end: metric.end,
    days: metric.days,
    periodReturnPct: metric.periodReturnPct,
    annualizedReturnPct: metric.annualizedReturnPct,
    volatilityPct: metric.volatilityPct,
    maxDrawdownPct: metric.maxDrawdownPct,
    sharpe: metric.sharpe,
  }
}

/** Aggregate top-10 holdings across snapshots, retaining stocks held by at least two funds. */
function commonHoldingsOf(snapshots: readonly FundSnapshot[], limit: number): CommonHolding[] {
  const map = new Map<string, { name: string, funds: Set<string>, combinedNavPct: number, perFund: Array<{ code: string, navPct: number }> }>()
  for (const snapshot of snapshots) {
    for (const row of snapshot.raw.holdings?.rows ?? []) {
      const entry = map.get(row.code) ?? { name: row.name, funds: new Set<string>(), combinedNavPct: 0, perFund: [] }
      entry.name = row.name
      entry.funds.add(snapshot.code)
      entry.combinedNavPct += row.navPct
      entry.perFund.push({ code: snapshot.code, navPct: row.navPct })
      map.set(row.code, entry)
    }
  }
  return [...map.entries()]
    .filter(([, entry]) => entry.funds.size >= 2)
    .map(([code, entry]) => ({
      code,
      name: entry.name,
      funds: entry.funds.size,
      combinedNavPct: round4(entry.combinedNavPct),
      perFund: entry.perFund,
    }))
    .sort((a, b) => b.funds - a.funds || b.combinedNavPct - a.combinedNavPct || a.code.localeCompare(b.code))
    .slice(0, limit)
}

/**
 * Compare already-computed snapshots over a common aligned window.
 * @param snapshots - one snapshot per fund (at least one; `fund_compare` requires two).
 * @param riskFreeRate - annual risk-free rate for the Sharpe ratio.
 * @param window - aligned window definition.
 * @param commonHoldingLimit - maximum common holdings rows (default 20).
 * @returns the deterministic comparison.
 */
export function compareSnapshots(
  snapshots: readonly FundSnapshot[],
  riskFreeRate: number,
  window: ComparisonWindowSpec,
  commonHoldingLimit = 20,
): ComparisonResult {
  if (snapshots.length === 0) throw new Error('comparison needs at least one snapshot')
  const commonEnd = commonNavEnd(snapshots)
  const gaps: string[] = []
  const rows: ComparisonFundRow[] = snapshots.map(snapshot => {
    const points = alignedNavPoints(snapshot, commonEnd, window)
    let aligned: ComparisonWindow | null = null
    if (points.length < 2) gaps.push(`aligned-window:${snapshot.code}`)
    else {
      try {
        aligned = compactComparisonWindow(windowMetrics(points, window.label, riskFreeRate))
      } catch (error) {
        gaps.push(`aligned-window:${snapshot.code}:${error instanceof Error ? error.message : String(error)}`)
      }
    }
    return {
      code: snapshot.code,
      name: snapshot.name,
      headline: headlineOf(snapshot),
      window: aligned,
      gaps: snapshot.gaps,
    }
  })
  return {
    commonEnd,
    commonEndDate: dateOf(commonEnd),
    window,
    rows,
    commonHoldings: commonHoldingsOf(snapshots, commonHoldingLimit),
    gaps,
  }
}

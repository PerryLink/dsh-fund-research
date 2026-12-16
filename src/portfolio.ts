/**
 * Deterministic equal/weighted fund-portfolio analysis over already-computed
 * snapshots: one common date cutoff, one aligned lookback window, a
 * constant-weight portfolio NAV series, and weighted top-10 holding exposure.
 * Pure functions; the tool writes the sealed portfolio artifacts around them.
 * @module dsh-fund-research/portfolio
 */

import type { FundSnapshot, NavPoint } from './model.ts'
import {
  alignedNavPoints,
  commonNavEnd,
  compareSnapshots,
  compactComparisonWindow,
  type ComparisonFundRow,
  type ComparisonWindow,
  type ComparisonWindowSpec,
} from './comparison.ts'
import { windowMetrics } from './metrics/performance.ts'

/** One weighted fund input. */
export interface PortfolioFundInput {
  code: string
  weight: number
  snapshot: FundSnapshot
}

/** One weighted top-holding exposure row. */
export interface PortfolioExposure {
  code: string
  name: string
  /** Weight × top-holding NAV weight, summed across funds (percentage points). */
  weightedNavPct: number
  funds: Array<{ code: string, weight: number, navPct: number }>
}

/** Pure portfolio result. */
export interface PortfolioResult {
  commonEnd: number
  commonEndDate: string
  window: ComparisonWindowSpec
  rows: ComparisonFundRow[]
  /** Constant-weight portfolio metrics over the common-date intersection; `null` when data is insufficient. */
  portfolioWindow: ComparisonWindow | null
  exposures: PortfolioExposure[]
  gaps: string[]
}

/** Aggregate top-10 holdings with each fund's portfolio weight. */
function weightedExposures(inputs: readonly PortfolioFundInput[], limit: number): PortfolioExposure[] {
  const map = new Map<string, { name: string, weightedNavPct: number, funds: PortfolioExposure['funds'] }>()
  for (const input of inputs) {
    for (const row of input.snapshot.raw.holdings?.rows ?? []) {
      const entry = map.get(row.code) ?? { name: row.name, weightedNavPct: 0, funds: [] }
      entry.name = row.name
      entry.weightedNavPct += input.weight * row.navPct
      entry.funds.push({ code: input.code, weight: input.weight, navPct: row.navPct })
      map.set(row.code, entry)
    }
  }
  return [...map.entries()]
    .map(([code, entry]) => ({
      code,
      name: entry.name,
      weightedNavPct: Math.round(entry.weightedNavPct * 10_000) / 10_000,
      funds: entry.funds,
    }))
    .sort((a, b) => b.weightedNavPct - a.weightedNavPct || a.code.localeCompare(b.code))
    .slice(0, limit)
}

/**
 * Analyze a weighted fund portfolio over a common aligned window.
 * @param inputs - weighted snapshots; weights must be positive and sum to one.
 * @param riskFreeRate - annual risk-free rate for Sharpe.
 * @param window - aligned window definition.
 * @param exposureLimit - maximum exposed top holdings (default 20).
 * @returns the deterministic portfolio analysis.
 */
export function analyzePortfolio(
  inputs: readonly PortfolioFundInput[],
  riskFreeRate: number,
  window: ComparisonWindowSpec,
  exposureLimit = 20,
): PortfolioResult {
  if (inputs.length === 0) throw new Error('portfolio needs at least one fund')
  const totalWeight = inputs.reduce((sum, input) => sum + input.weight, 0)
  if (!Number.isFinite(totalWeight) || Math.abs(totalWeight - 1) > 1e-6) {
    throw new Error(`portfolio weights must sum to 1, got ${totalWeight}`)
  }
  for (const input of inputs) {
    if (!Number.isFinite(input.weight) || input.weight <= 0) throw new Error(`portfolio weight for ${input.code} must be positive`)
  }
  const snapshots = inputs.map(input => input.snapshot)
  const commonEnd = commonNavEnd(snapshots)
  const comparison = compareSnapshots(snapshots, riskFreeRate, window)
  const pointsPerFund = snapshots.map(snapshot => alignedNavPoints(snapshot, commonEnd, window))
  const rateMaps = pointsPerFund.map(points => new Map(points.map(point => [point.t, point.nav])))
  const commonDates = [...rateMaps[0]!.keys()]
    .filter(date => rateMaps.every(map => map.has(date)))
    .sort((a, b) => a - b)

  let portfolioWindow: ComparisonWindow | null = null
  const extraGaps: string[] = []
  if (commonDates.length < 2) {
    extraGaps.push('portfolio-window')
  } else {
    const points: NavPoint[] = [{ t: commonDates[0]!, nav: 1, dailyReturn: 0 }]
    let value = 1
    for (let index = 1; index < commonDates.length; index++) {
      const date = commonDates[index]!
      const previousDate = commonDates[index - 1]!
      let periodReturn = 0
      for (const [fundIndex, input] of inputs.entries()) {
        const map = rateMaps[fundIndex]!
        const previous = map.get(previousDate)
        const current = map.get(date)
        if (previous === undefined || current === undefined || previous <= 0) {
          throw new Error(`portfolio NAV missing for ${input.code} on the common date series`)
        }
        periodReturn += input.weight * (current / previous - 1)
      }
      value *= 1 + periodReturn
      points.push({ t: date, nav: value, dailyReturn: periodReturn * 100 })
    }
    portfolioWindow = compactComparisonWindow(windowMetrics(points, window.label, riskFreeRate))
  }
  return {
    commonEnd,
    commonEndDate: comparison.commonEndDate,
    window,
    rows: comparison.rows,
    portfolioWindow,
    exposures: weightedExposures(inputs, exposureLimit),
    gaps: [...new Set([...comparison.gaps, ...extraGaps])],
  }
}

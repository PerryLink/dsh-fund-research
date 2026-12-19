/**
 * v2.0 P0 integrity & concurrency helpers for `dsh-fund-research`:
 * - Enforces adjusted NAV (`复权单位净值`) basis, `as_of_date`, `benchmark_code`,
 *   and T+1/T+2 `stale_flag` checks.
 * - Provides bounded 2–3 concurrency rate-limit + jitter execution for batch
 *   `fund_compare` / `fund_portfolio` fetches.
 *
 * @module dsh-fund-research/nav-integrity
 */

import type { NavPoint } from './model.ts'

/** Canonical NAV basis required for multi-period performance & drawdown metrics. */
export const NAV_BASIS_ADJUSTED = '复权单位净值' as const

export type NavBasis = '复权单位净值' | '单位净值' | '累计净值'

export interface NavIntegrityMeta {
  readonly navBasis: NavBasis
  readonly asOfDate: string
  readonly benchmarkCode: string
  readonly latestNavDate: string | null
  readonly lagCalendarDays: number
  readonly staleFlag: boolean
  readonly warnings: readonly string[]
}

const MS_PER_DAY = 86_400_000

/** Format UTC timestamp (ms) as `YYYY-MM-DD`. */
function toIsoDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

/**
 * Evaluate NAV basis, `as_of_date`, `benchmark_code`, and T+1/T+2 staleness.
 * Default max lag is 4 calendar days (covers weekend + T+1/T+2 settlement).
 */
export function evaluateNavIntegrity(
  navTrend: readonly NavPoint[],
  options: {
    readonly navBasis?: NavBasis
    readonly asOfDate: string
    readonly benchmarkCode: string
    readonly maxLagCalendarDays?: number
  },
): NavIntegrityMeta {
  const navBasis = options.navBasis ?? NAV_BASIS_ADJUSTED
  const maxLag = options.maxLagCalendarDays ?? 4
  const warnings: string[] = []
  if (navBasis !== NAV_BASIS_ADJUSTED) {
    warnings.push(`nav_basis is ${navBasis}; expected ${NAV_BASIS_ADJUSTED} for split/dividend-adjusted performance`)
  }
  if (options.benchmarkCode.trim() === '') {
    warnings.push('benchmark_code is empty')
  }
  const latest = navTrend.at(-1)
  if (latest === undefined) {
    warnings.push('navTrend is empty')
    return {
      navBasis,
      asOfDate: options.asOfDate,
      benchmarkCode: options.benchmarkCode,
      latestNavDate: null,
      lagCalendarDays: Number.POSITIVE_INFINITY,
      staleFlag: true,
      warnings,
    }
  }
  const asOfMs = Date.parse(`${options.asOfDate}T00:00:00Z`)
  const latestNavDate = toIsoDate(latest.t)
  const lagCalendarDays = Number.isFinite(asOfMs)
    ? Math.max(0, Math.floor((asOfMs - latest.t) / MS_PER_DAY))
    : 0
  const staleFlag = lagCalendarDays > maxLag
  if (staleFlag) {
    warnings.push(`stale NAV: latest ${latestNavDate} lags as_of_date ${options.asOfDate} by ${lagCalendarDays} days (T+1/T+2 threshold ${maxLag}d)`)
  }
  return {
    navBasis,
    asOfDate: options.asOfDate,
    benchmarkCode: options.benchmarkCode,
    latestNavDate,
    lagCalendarDays,
    staleFlag,
    warnings,
  }
}

export interface ConcurrencyOptions {
  /** Max concurrent workers; clamped to 1..3 (default 2) to stay polite to upstream endpoints. */
  readonly concurrency?: number
  /** Base delay (ms) between task launches per worker (default 0). */
  readonly minDelayMs?: number
  /** Random jitter (ms) added to delay (default 0). */
  readonly jitterMs?: number
  /** Injectable sleep for deterministic tests. */
  readonly sleepImpl?: (ms: number) => Promise<void>
  /** Injectable RNG (0..1) for deterministic tests. */
  readonly randomImpl?: () => number
}

/**
 * Execute an async worker across items with bounded concurrency (clamped to
 * 1..3) and optional polite rate-limit jitter, preserving input order.
 */
export async function mapWithConcurrencyLimit<T, R>(
  items: readonly T[],
  worker: (item: T, index: number) => Promise<R>,
  options: ConcurrencyOptions = {},
): Promise<R[]> {
  if (items.length === 0) return []
  const concurrency = Math.max(1, Math.min(3, Math.floor(options.concurrency ?? 2)))
  const minDelayMs = Math.max(0, options.minDelayMs ?? 0)
  const jitterMs = Math.max(0, options.jitterMs ?? 0)
  const sleepImpl = options.sleepImpl ?? ((ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)))
  const randomImpl = options.randomImpl ?? Math.random

  const results = new Array<R>(items.length)
  let nextIndex = 0

  const runWorker = async (): Promise<void> => {
    while (true) {
      const current = nextIndex
      if (current >= items.length) return
      nextIndex += 1
      if (current > 0 && (minDelayMs > 0 || jitterMs > 0)) {
        const delay = minDelayMs + Math.floor(randomImpl() * jitterMs)
        if (delay > 0) await sleepImpl(delay)
      }
      results[current] = await worker(items[current]!, current)
    }
  }

  const workerCount = Math.min(concurrency, items.length)
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()))
  return results
}

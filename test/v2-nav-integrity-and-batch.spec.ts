/**
 * v2.0 P0 tests: adjusted NAV integrity (`复权单位净值`), `as_of_date`,
 * `benchmark_code`, T+1/T+2 `stale_flag`, and 2-3 concurrency rate-limit + jitter.
 */

import { describe, expect, it } from 'vitest'
import {
  NAV_BASIS_ADJUSTED,
  evaluateNavIntegrity,
  mapWithConcurrencyLimit,
} from '../src/nav-integrity.ts'

describe('evaluateNavIntegrity', () => {
  it('passes for fresh adjusted NAV within T+1/T+2 threshold', () => {
    const t = Date.parse('2026-12-17T00:00:00Z')
    const meta = evaluateNavIntegrity(
      [{ t, nav: 1.5, adjustedNav: 2.1, dailyReturn: 0.5 }],
      { navBasis: NAV_BASIS_ADJUSTED, asOfDate: '2026-12-18', benchmarkCode: '000300.SH' },
    )
    expect(meta.navBasis).toBe('复权单位净值')
    expect(meta.staleFlag).toBe(false)
    expect(meta.lagCalendarDays).toBe(1)
    expect(meta.warnings).toEqual([])
  })

  it('flags stale NAV and non-adjusted basis', () => {
    const t = Date.parse('2026-12-01T00:00:00Z')
    const meta = evaluateNavIntegrity(
      [{ t, nav: 1.2, dailyReturn: 0.1 }],
      { navBasis: '单位净值', asOfDate: '2026-12-18', benchmarkCode: '000300.SH' },
    )
    expect(meta.staleFlag).toBe(true)
    expect(meta.warnings.length).toBeGreaterThanOrEqual(2)
  })
})

describe('mapWithConcurrencyLimit', () => {
  it('caps concurrency to at most 3, applies jitter, and preserves output order', async () => {
    let active = 0
    let peak = 0
    const delays: number[] = []
    const items = ['000001', '000002', '000003', '000004', '000005']

    const out = await mapWithConcurrencyLimit(
      items,
      async (code) => {
        active += 1
        peak = Math.max(peak, active)
        await Promise.resolve()
        active -= 1
        return `done:${code}`
      },
      {
        concurrency: 10, // clamped to 3
        minDelayMs: 25,
        jitterMs: 10,
        randomImpl: () => 0.5,
        sleepImpl: async (ms) => { delays.push(ms) },
      },
    )

    expect(peak).toBeLessThanOrEqual(3)
    expect(out).toEqual(items.map(c => `done:${c}`))
    expect(delays.length).toBeGreaterThan(0)
    expect(delays.every(ms => ms === 30)).toBe(true)
  })
})

import { describe, expect, it } from 'vitest'
import { buildFixtureSnapshot, loadFixtures } from './fixtures.ts'
import { headlineOf } from '../src/headline.ts'
import type { FundSnapshot } from '../src/model.ts'

describe('FundHeadline', () => {
  it('bounds the sparkline while keeping the latest point', async () => {
    const snapshot = buildFixtureSnapshot(await loadFixtures())
    const headline = headlineOf(snapshot)
    expect(headline.sparkline.length).toBeLessThanOrEqual(48)
    expect(headline.sparkline.at(-1)?.t).toBe(snapshot.raw.navTrend.at(-1)?.t)
    expect(headline.holdings?.top.length).toBeGreaterThan(0)
    expect(headline.style).not.toBeNull()
    expect(headline.latestScaleYi).not.toBeNull()
  })

  it('degrades missing holdings, style, scale, allocation, and short NAV to nulls instead of inventing data', async () => {
    const snapshot = buildFixtureSnapshot(await loadFixtures())
    const gapped: FundSnapshot = {
      ...snapshot,
      raw: {
        ...snapshot.raw,
        navTrend: [],
        holdings: null,
        scaleHistory: { dates: [], values: [] },
        assetAllocation: { dates: [], stockPct: [], bondPct: [], cashPct: [], netAsset: [] },
      },
      computed: {
        ...snapshot.computed,
        holdings: null,
        style: null,
      },
    }
    const headline = headlineOf(gapped)
    expect(headline.holdings).toBeNull()
    expect(headline.style).toBeNull()
    expect(headline.latestScaleYi).toBeNull()
    expect(headline.assetAllocation).toBeNull()
    expect(headline.sparkline).toEqual([])
  })

  it('handles a typed holdings gap even if computed holdings are still present, and fills a short allocation tail with zero', async () => {
    const snapshot = buildFixtureSnapshot(await loadFixtures())
    const gapped: FundSnapshot = {
      ...snapshot,
      raw: {
        ...snapshot.raw,
        holdings: null,
        assetAllocation: { dates: ['2025-03-31'], stockPct: [], bondPct: [], cashPct: [], netAsset: [] },
      },
    }
    const headline = headlineOf(gapped)
    expect(headline.holdings).toBeNull()
    expect(headline.assetAllocation).toEqual({ date: '2025-03-31', stockPct: 0, bondPct: 0, cashPct: 0 })
  })
})

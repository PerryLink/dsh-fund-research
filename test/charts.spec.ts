import { describe, expect, it } from 'vitest'
import { buildFixtureSnapshot, loadFixtures } from './fixtures.ts'
import { buildCharts } from '../src/charts.ts'
import type { FundSnapshot } from '../src/model.ts'

describe('deterministic report charts', () => {
  it('builds all five charts with stable hashes', async () => {
    const snapshot = buildFixtureSnapshot(await loadFixtures())
    const first = buildCharts(snapshot)
    const second = buildCharts(snapshot)
    expect(first.map(chart => chart.file)).toEqual([
      'charts/nav.svg',
      'charts/drawdown.svg',
      'charts/scale.svg',
      'charts/allocation.svg',
      'charts/holdings.svg',
    ])
    expect(first).toEqual(second)
    for (const chart of first) {
      expect(chart.svg.startsWith('<svg')).toBe(true)
      expect(chart.svg.endsWith('</svg>')).toBe(true)
      expect(chart.sha256).toHaveLength(64)
    }
  })

  it('renders explicit placeholders when source sections are missing', async () => {
    const snapshot = buildFixtureSnapshot(await loadFixtures())
    const gapped: FundSnapshot = {
      ...snapshot,
      raw: {
        ...snapshot.raw,
        navTrend: snapshot.raw.navTrend.slice(0, 1),
        scaleHistory: { dates: [], values: [] },
        assetAllocation: { dates: [], stockPct: [], bondPct: [], cashPct: [], netAsset: [] },
        holdings: null,
      },
    }
    const charts = buildCharts(gapped)
    expect(charts.find(chart => chart.file === 'charts/nav.svg')?.svg).toContain('数据不足')
    expect(charts.find(chart => chart.file === 'charts/drawdown.svg')?.svg).toContain('数据不足')
    expect(charts.find(chart => chart.file === 'charts/scale.svg')?.svg).toContain('数据不足')
    expect(charts.find(chart => chart.file === 'charts/allocation.svg')?.svg).toContain('数据不足')
    expect(charts.find(chart => chart.file === 'charts/holdings.svg')?.svg).toContain('数据缺口')
  })

  it('handles zero allocation components, special characters, and non-finite values', async () => {
    const snapshot = buildFixtureSnapshot(await loadFixtures())
    const holdings = snapshot.raw.holdings
    if (holdings === null) throw new Error('fixture holdings missing')
    const modified: FundSnapshot = {
      ...snapshot,
      raw: {
        ...snapshot.raw,
        assetAllocation: {
          dates: ['2025-03-31', '2025-06-30', '2025-09-30'],
          stockPct: [0, 50, 0],
          bondPct: [0, 0, 60],
          cashPct: [100, 50, 40],
          netAsset: [100, 110, 120],
        },
        scaleHistory: { dates: ['2025-03-31', '2025-06-30'], values: [Number.NaN, Number.NaN] },
        holdings: {
          ...holdings,
          rows: holdings.rows.map((row, index) => index === 0 ? { ...row, name: 'A&B<C>D"E\'F' } : row),
        },
      },
    }
    const charts = buildCharts(modified)
    expect(charts.find(chart => chart.file === 'charts/allocation.svg')?.svg).toContain('现金')
    expect(charts.find(chart => chart.file === 'charts/holdings.svg')?.svg).toContain('A&amp;B&lt;C&gt;D&quot;E&apos;F')
    expect(charts.find(chart => chart.file === 'charts/scale.svg')?.svg).toContain('—')
  })
})

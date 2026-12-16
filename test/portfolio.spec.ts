import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { CallId } from './call-id.ts'
import { JobId } from '@deepseek-ai/dsh-jobs'
import { afterEach, describe, expect, it } from 'vitest'
import { mountBase, unmountBase, type BaseHarness } from './harness.ts'
import { buildFixtureSnapshot, FIXTURE_CODE, loadFixtures } from './fixtures.ts'
import { fundResearchDomainSpec } from '../src/store.ts'
import { analyzePortfolio } from '../src/portfolio.ts'
import { COMPARISON_WINDOWS } from '../src/comparison.ts'
import { computeMetrics } from '../src/sources/snapshot.ts'
import type { FundSnapshot } from '../src/model.ts'

const fibers: Array<{ dispose(): Promise<void> }> = []
const bases: BaseHarness[] = []
afterEach(async () => {
  await Promise.all(fibers.splice(0).map(fiber => fiber.dispose()))
  await Promise.all(bases.splice(0).map(base => unmountBase(base)))
})

async function twoSnapshots(): Promise<{ first: FundSnapshot, second: FundSnapshot }> {
  const first = buildFixtureSnapshot(await loadFixtures())
  const holdings = first.raw.holdings
  if (holdings === null) throw new Error('fixture holdings missing')
  const scaleFrom = first.raw.navTrend.length - 30
  const raw = {
    ...first.raw,
    navTrend: first.raw.navTrend.map((point, index) => index < scaleFrom ? point : { ...point, nav: point.nav * 1.2 }),
    holdings: { ...holdings, rows: holdings.rows.slice(0, 5) },
  }
  const second = {
    ...first,
    code: '000001',
    name: '测试基金B',
    raw,
    computed: computeMetrics(raw, first.parameters.riskFreeRate),
  }
  return { first, second }
}

describe('analyzePortfolio', () => {
  it('builds a constant-weight portfolio window and weighted exposures', async () => {
    const { first, second } = await twoSnapshots()
    const result = analyzePortfolio([
      { code: FIXTURE_CODE, weight: 0.6, snapshot: first },
      { code: second.code, weight: 0.4, snapshot: second },
    ], first.parameters.riskFreeRate, COMPARISON_WINDOWS['1y'])
    expect(result.rows).toHaveLength(2)
    expect(result.portfolioWindow).not.toBeNull()
    expect(result.exposures.length).toBeGreaterThan(0)
    expect(result.exposures[0]?.weightedNavPct).toBeGreaterThan(0)
    expect(result.gaps).toEqual([])
  })

  it('rejects weights that do not sum to one', async () => {
    const { first } = await twoSnapshots()
    expect(() => analyzePortfolio([{ code: FIXTURE_CODE, weight: 0.5, snapshot: first }], 0.02, COMPARISON_WINDOWS['1y'])).toThrow(/sum to 1/u)
  })

  it('rejects empty inputs and non-positive weights', async () => {
    const { first, second } = await twoSnapshots()
    expect(() => analyzePortfolio([], 0.02, COMPARISON_WINDOWS['1y'])).toThrow(/at least one/u)
    expect(() => analyzePortfolio([
      { code: FIXTURE_CODE, weight: 1.2, snapshot: first },
      { code: second.code, weight: -0.2, snapshot: second },
    ], 0.02, COMPARISON_WINDOWS['1y'])).toThrow(/must be positive/u)
  })

  it('declares an insufficient common-date series and rejects a non-positive common NAV', async () => {
    const { first, second } = await twoSnapshots()
    const short = { ...second, code: '000002', raw: { ...second.raw, navTrend: second.raw.navTrend.slice(0, 1) } }
    const insufficient = analyzePortfolio([
      { code: FIXTURE_CODE, weight: 0.5, snapshot: first },
      { code: short.code, weight: 0.5, snapshot: short },
    ], 0.02, COMPARISON_WINDOWS['1y'])
    expect(insufficient.portfolioWindow).toBeNull()
    expect(insufficient.gaps).toContain('portfolio-window')

    const firstPoint = second.raw.navTrend[0]
    const secondPoint = second.raw.navTrend[1]
    if (firstPoint === undefined || secondPoint === undefined) throw new Error('fixture NAV too short')
    const zeroNav = { ...second, code: '000003', raw: { ...second.raw, navTrend: [{ ...firstPoint, nav: 0 }, secondPoint] } }
    expect(() => analyzePortfolio([
      { code: FIXTURE_CODE, weight: 0.5, snapshot: first },
      { code: zeroNav.code, weight: 0.5, snapshot: zeroNav },
    ], 0.02, COMPARISON_WINDOWS['1y'])).toThrow(/portfolio NAV missing/u)
  })
})

describe('fund_portfolio tool (offline)', () => {
  it('seals a portfolio directory with snapshots, data, report and manifest', async () => {
    const { first, second } = await twoSnapshots()
    const base = await mountBase('fund-portfolio')
    bases.push(base)
    const domain = await base.ctx.storageDomain.open(fundResearchDomainSpec)
    await domain.table('snapshots').put(FIXTURE_CODE, { code: FIXTURE_CODE, storedAt: Date.now(), snapshot: first })
    await domain.table('snapshots').put(second.code, { code: second.code, storedAt: Date.now(), snapshot: second })
    await domain.close()
    const plugin = await import('../src/index.ts')
    const fiber = await base.ctx.plugin(plugin as never, { offline: true } as never)
    fibers.push(fiber)
    const batch = await base.ctx.tools.execute({
      calls: [{
        type: 'tool-call',
        id: CallId('fund-portfolio-call'),
        name: 'fund_portfolio',
        arguments: JSON.stringify({ holdings: [{ code: FIXTURE_CODE, weight: 0.6 }, { code: second.code, weight: 0.4 }], window: '1y' }),
      }],
      agent: base.agent,
      signal: new AbortController().signal,
    })
    const result = batch.results[0]?.result
    expect(result?.isError).toBe(false)
    const value = result?.value as Record<string, unknown>
    expect(value.kind).toBe('portfolio')
    expect(value.portfolioWindow).not.toBeNull()
    expect(value.funds).toHaveLength(2)
    expect(value.exposures).toBeInstanceOf(Array)
    const reportPath = path.join(base.workspace, String(value.reportPath))
    expect(existsSync(reportPath)).toBe(true)
    const report = await readFile(reportPath, 'utf8')
    expect(report).toContain('多基金组合透视')
    expect(report).toContain('常数权重')
    expect(report).toContain('不构成投资建议')
    const data = JSON.parse(await readFile(path.join(base.workspace, String(value.dataPath)), 'utf8')) as Record<string, unknown>
    expect(data.schema).toBe('dsh-fund-research/portfolio@v1')
    const manifest = JSON.parse(await readFile(path.join(base.workspace, String(value.manifestPath)), 'utf8')) as Record<string, unknown>
    expect(manifest.schema).toBe('dsh-fund-research/portfolio-manifest@v1')
    expect(manifest.reportSha256).toBe(value.reportSha256)
    const funds = value.funds as Array<{ snapshotPath: string }>
    for (const fund of funds) expect(existsSync(path.join(base.workspace, fund.snapshotPath))).toBe(true)
  })

  it('runs as a background job and settles with the portfolio summary', async () => {
    const { first, second } = await twoSnapshots()
    const base = await mountBase('fund-portfolio-background')
    bases.push(base)
    const domain = await base.ctx.storageDomain.open(fundResearchDomainSpec)
    await domain.table('snapshots').put(FIXTURE_CODE, { code: FIXTURE_CODE, storedAt: Date.now(), snapshot: first })
    await domain.table('snapshots').put(second.code, { code: second.code, storedAt: Date.now(), snapshot: second })
    await domain.close()
    const plugin = await import('../src/index.ts')
    const fiber = await base.ctx.plugin(plugin as never, { offline: true } as never)
    fibers.push(fiber)
    const batch = await base.ctx.tools.execute({
      calls: [{ type: 'tool-call', id: CallId('fund-portfolio-background'), name: 'fund_portfolio', arguments: JSON.stringify({ holdings: [{ code: FIXTURE_CODE, weight: 0.5 }, { code: second.code, weight: 0.5 }], background: true }) }],
      agent: base.agent,
      signal: new AbortController().signal,
    })
    const result = batch.results[0]?.result
    expect(result?.isError).toBe(false)
    const value = result?.value as { kind: string, jobId: string }
    expect(value.kind).toBe('background')
    expect(value.jobId).toMatch(/^fund-portfolio-/u)
    const settled = await base.ctx.jobs.wait(JobId(value.jobId), 15_000, base.agent.id)
    expect(settled.status).toBe('completed')
    const read = base.ctx.jobs.read(JobId(value.jobId), base.agent.id)
    const text = [...read.chunks.map(chunk => chunk.text), read.result ?? ''].join('\n')
    expect(text).toContain('基金组合透视')
    expect(text).toContain('report.md')
  })

  it('fails loudly instead of renormalizing a failed holding', async () => {
    const base = await mountBase('fund-portfolio-missing')
    bases.push(base)
    const plugin = await import('../src/index.ts')
    const fiber = await base.ctx.plugin(plugin as never, { offline: true } as never)
    fibers.push(fiber)
    const batch = await base.ctx.tools.execute({
      calls: [{ type: 'tool-call', id: CallId('fund-portfolio-missing-call'), name: 'fund_portfolio', arguments: JSON.stringify({ holdings: [{ code: FIXTURE_CODE, weight: 0.5 }, { code: '000001', weight: 0.5 }] }) }],
      agent: base.agent,
      signal: new AbortController().signal,
    })
    expect(batch.results[0]?.result.isError).toBe(true)
  })

  it('handles a one-fund portfolio with no holdings and rejects malformed allocations', async () => {
    const { first, second } = await twoSnapshots()
    const noHoldings = {
      ...first,
      code: '000004',
      name: '无持仓基金',
      raw: { ...first.raw, holdings: null },
      computed: { ...first.computed, holdings: null, style: null },
    }
    const base = await mountBase('fund-portfolio-edge')
    bases.push(base)
    const domain = await base.ctx.storageDomain.open(fundResearchDomainSpec)
    await domain.table('snapshots').put(FIXTURE_CODE, { code: FIXTURE_CODE, storedAt: Date.now(), snapshot: first })
    await domain.table('snapshots').put(second.code, { code: second.code, storedAt: Date.now(), snapshot: second })
    await domain.table('snapshots').put(noHoldings.code, { code: noHoldings.code, storedAt: Date.now(), snapshot: noHoldings })
    await domain.close()
    const plugin = await import('../src/index.ts')
    const fiber = await base.ctx.plugin(plugin as never, { offline: true } as never)
    fibers.push(fiber)
    const call = async (id: string, args: Record<string, unknown>) => {
      const batch = await base.ctx.tools.execute({
        calls: [{ type: 'tool-call', id: CallId(id), name: 'fund_portfolio', arguments: JSON.stringify(args) }],
        agent: base.agent,
        signal: new AbortController().signal,
      })
      return batch.results[0]?.result
    }
    const single = await call('portfolio-single', { holdings: [{ code: noHoldings.code, weight: 1 }] })
    expect(single?.isError).toBe(false)
    const singleValue = single?.value as Record<string, unknown>
    expect((singleValue.exposures as unknown[])).toEqual([])
    const singleText = (single?.content ?? []).map(item => item.type === 'text' ? item.text : '').join('\n')
    expect(singleText).toContain('基金组合透视')
    expect(singleText).not.toContain('加权前十大重仓：')
    const threeYear = await call('portfolio-three-year', { holdings: [{ code: noHoldings.code, weight: 1 }], window: '3y' })
    expect(threeYear?.isError).toBe(false)
    if (threeYear === undefined) throw new Error('portfolio result missing')
    expect((threeYear.value as Record<string, unknown>).windowKey).toBe('3y')
    expect(String((threeYear.value as Record<string, unknown>).windowLabel)).toContain('近3年')

    const invalid = await Promise.all([
      call('portfolio-empty', { holdings: [] }),
      call('portfolio-too-many', { holdings: Array.from({ length: 9 }, (_, index) => ({ code: String(100000 + index), weight: 1 / 9 })) }),
      call('portfolio-duplicate', { holdings: [{ code: FIXTURE_CODE, weight: 0.5 }, { code: FIXTURE_CODE, weight: 0.5 }] }),
      call('portfolio-negative', { holdings: [{ code: FIXTURE_CODE, weight: 1.2 }, { code: second.code, weight: -0.2 }] }),
      call('portfolio-sum', { holdings: [{ code: FIXTURE_CODE, weight: 0.4 }, { code: second.code, weight: 0.4 }] }),
      call('portfolio-bad-window', { holdings: [{ code: FIXTURE_CODE, weight: 1 }], window: '2y' }),
      call('portfolio-bad-date', { holdings: [{ code: FIXTURE_CODE, weight: 1 }], asOfDate: '2024-02-30' }),
      call('portfolio-missing', { holdings: [{ code: FIXTURE_CODE, weight: 0.5 }, { code: '999999', weight: 0.5 }] }),
    ])
    for (const result of invalid) expect(result?.isError).toBe(true)
  })
})

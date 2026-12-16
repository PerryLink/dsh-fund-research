import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { CallId } from './call-id.ts'
import { JobId } from '@deepseek-ai/dsh-jobs'
import { afterEach, describe, expect, it } from 'vitest'
import { mountBase, unmountBase, type BaseHarness } from './harness.ts'
import { buildFixtureSnapshot, FIXTURE_CODE, loadFixtures } from './fixtures.ts'
import { fundResearchDomainSpec } from '../src/store.ts'
import { compareSnapshots, COMPARISON_WINDOWS } from '../src/comparison.ts'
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

describe('compareSnapshots', () => {
  it('aligns one lookback window on a common end and aggregates common holdings', async () => {
    const { first, second } = await twoSnapshots()
    const result = compareSnapshots([first, second], first.parameters.riskFreeRate, COMPARISON_WINDOWS['1y'])
    expect(result.commonEndDate).toBe(first.computed.performance.latestDate)
    expect(result.rows).toHaveLength(2)
    expect(result.rows[0]?.window?.periodReturnPct).not.toBe(result.rows[1]?.window?.periodReturnPct)
    expect(result.commonHoldings).toHaveLength(5)
    expect(result.commonHoldings[0]?.funds).toBe(2)
    expect(result.gaps).toEqual([])
  })

  it('declares an alignment gap when the common window has too few points', async () => {
    const { first, second } = await twoSnapshots()
    const short = { ...second, code: '000002', raw: { ...second.raw, navTrend: second.raw.navTrend.slice(0, 1) } }
    const result = compareSnapshots([first, short], first.parameters.riskFreeRate, COMPARISON_WINDOWS['1y'])
    expect(result.rows.find(row => row.code === '000002')?.window).toBeNull()
    expect(result.gaps).toContain('aligned-window:000002')
  })

  it('supports one snapshot for the portfolio seam and rejects empty input/NAV series', async () => {
    const { first, second } = await twoSnapshots()
    expect(compareSnapshots([first], first.parameters.riskFreeRate, COMPARISON_WINDOWS['1y']).rows).toHaveLength(1)
    expect(() => compareSnapshots([], first.parameters.riskFreeRate, COMPARISON_WINDOWS['1y'])).toThrow(/at least one/u)
    const empty = { ...second, code: '000003', raw: { ...second.raw, navTrend: [] } }
    expect(() => compareSnapshots([first, empty], first.parameters.riskFreeRate, COMPARISON_WINDOWS['1y'])).toThrow(/empty NAV series/u)
  })

  it('declares a window-computation failure as a gap instead of throwing', async () => {
    const { first, second } = await twoSnapshots()
    const firstPoint = second.raw.navTrend[0]
    const secondPoint = second.raw.navTrend[1]
    if (firstPoint === undefined || secondPoint === undefined) throw new Error('fixture NAV too short')
    const zeroStart = {
      ...second,
      raw: { ...second.raw, navTrend: [{ ...firstPoint, nav: 0 }, secondPoint] },
    }
    const result = compareSnapshots([first, zeroStart], first.parameters.riskFreeRate, COMPARISON_WINDOWS['1y'])
    expect(result.rows.find(row => row.code === second.code)?.window).toBeNull()
    expect(result.gaps.some(gap => gap.startsWith(`aligned-window:${second.code}:`))).toBe(true)
  })
})

describe('fund_compare tool (offline)', () => {
  it('seals a comparison directory with copy snapshots, data and manifest', async () => {
    const { first, second } = await twoSnapshots()
    const base = await mountBase('fund-compare')
    bases.push(base)
    const domain = await base.ctx.storageDomain.open(fundResearchDomainSpec)
    await domain.table('snapshots').put(FIXTURE_CODE, { code: FIXTURE_CODE, storedAt: Date.now(), snapshot: first })
    await domain.table('snapshots').put(second.code, { code: second.code, storedAt: Date.now(), snapshot: second })
    await domain.close()
    const plugin = await import('../src/index.ts')
    const fiber = await base.ctx.plugin(plugin as never, { offline: true } as never)
    fibers.push(fiber)
    const batch = await base.ctx.tools.execute({
      calls: [{ type: 'tool-call', id: CallId('fund-compare-call'), name: 'fund_compare', arguments: JSON.stringify({ codes: [FIXTURE_CODE, second.code], window: '1y' }) }],
      agent: base.agent,
      signal: new AbortController().signal,
    })
    const result = batch.results[0]?.result
    expect(result?.isError).toBe(false)
    const value = result?.value as Record<string, unknown>
    expect(value.kind).toBe('comparison')
    expect(value.windowKey).toBe('1y')
    expect(value.funds).toHaveLength(2)
    expect(value.commonHoldings).toHaveLength(5)
    expect(Array.isArray(value.failed)).toBe(true)
    const reportPath = path.join(base.workspace, String(value.reportPath))
    expect(existsSync(reportPath)).toBe(true)
    const report = await readFile(reportPath, 'utf8')
    expect(report).toContain('多基金对比研究')
    expect(report).toContain('共同重仓')
    expect(report).toContain('不构成投资建议')
    const data = JSON.parse(await readFile(path.join(base.workspace, String(value.dataPath)), 'utf8')) as Record<string, unknown>
    expect(data.schema).toBe('dsh-fund-research/compare@v1')
    expect((data.funds as unknown[]).length).toBe(2)
    const manifest = JSON.parse(await readFile(path.join(base.workspace, String(value.manifestPath)), 'utf8')) as Record<string, unknown>
    expect(manifest.schema).toBe('dsh-fund-research/compare-manifest@v1')
    expect(manifest.reportSha256).toBe(value.reportSha256)
    const funds = value.funds as Array<{ snapshotPath: string }>
    for (const fund of funds) expect(existsSync(path.join(base.workspace, fund.snapshotPath))).toBe(true)
  })

  it('runs as a background job and settles with the comparison summary', async () => {
    const { first, second } = await twoSnapshots()
    const base = await mountBase('fund-compare-background')
    bases.push(base)
    const domain = await base.ctx.storageDomain.open(fundResearchDomainSpec)
    await domain.table('snapshots').put(FIXTURE_CODE, { code: FIXTURE_CODE, storedAt: Date.now(), snapshot: first })
    await domain.table('snapshots').put(second.code, { code: second.code, storedAt: Date.now(), snapshot: second })
    await domain.close()
    const plugin = await import('../src/index.ts')
    const fiber = await base.ctx.plugin(plugin as never, { offline: true } as never)
    fibers.push(fiber)
    const batch = await base.ctx.tools.execute({
      calls: [{ type: 'tool-call', id: CallId('fund-compare-background'), name: 'fund_compare', arguments: JSON.stringify({ codes: [FIXTURE_CODE, second.code], background: true }) }],
      agent: base.agent,
      signal: new AbortController().signal,
    })
    const result = batch.results[0]?.result
    expect(result?.isError).toBe(false)
    const value = result?.value as { kind: string, jobId: string }
    expect(value.kind).toBe('background')
    expect(value.jobId).toMatch(/^fund-compare-/u)
    const settled = await base.ctx.jobs.wait(JobId(value.jobId), 15_000, base.agent.id)
    expect(settled.status).toBe('completed')
    const read = base.ctx.jobs.read(JobId(value.jobId), base.agent.id)
    const text = [...read.chunks.map(chunk => chunk.text), read.result ?? ''].join('\n')
    expect(text).toContain('基金对比')
    expect(text).toContain('report.md')
    const failedBatch = await base.ctx.tools.execute({
      calls: [{ type: 'tool-call', id: CallId('fund-compare-background-failed'), name: 'fund_compare', arguments: JSON.stringify({ codes: [FIXTURE_CODE, '999999'], background: true }) }],
      agent: base.agent,
      signal: new AbortController().signal,
    })
    const failedValue = failedBatch.results[0]?.result.value as { kind: string, jobId: string }
    expect(failedValue.kind).toBe('background')
    const failedSettled = await base.ctx.jobs.wait(JobId(failedValue.jobId), 15_000, base.agent.id)
    expect(failedSettled.status).toBe('failed')
    const failedRead = base.ctx.jobs.read(JobId(failedValue.jobId), base.agent.id)
    expect([...failedRead.chunks.map(chunk => chunk.text), failedRead.result ?? ''].join('\n')).toContain('failed:')
  })

  it('fails loud when background has no jobs service or no agent owner', async () => {
    const noJobs = await mountBase('fund-compare-no-jobs', { jobs: false })
    bases.push(noJobs)
    const plugin = await import('../src/index.ts')
    const noJobsFiber = await noJobs.ctx.plugin(plugin as never, { offline: true } as never)
    fibers.push(noJobsFiber)
    const noJobsBatch = await noJobs.ctx.tools.execute({
      calls: [{ type: 'tool-call', id: CallId('fund-compare-no-jobs'), name: 'fund_compare', arguments: JSON.stringify({ codes: [FIXTURE_CODE, '000001'], background: true }) }],
      agent: noJobs.agent,
      signal: new AbortController().signal,
    })
    expect(noJobsBatch.results[0]?.result.isError).toBe(true)

    const withJobs = await mountBase('fund-compare-no-owner')
    bases.push(withJobs)
    const withJobsFiber = await withJobs.ctx.plugin(plugin as never, { offline: true } as never)
    fibers.push(withJobsFiber)
    const tool = withJobs.ctx.tools.get('fund_compare')
    if (tool === undefined) throw new Error('fund_compare tool is not registered')
    await expect(tool.execute({ codes: [FIXTURE_CODE, '000001'], background: true }, { agent: undefined, signal: new AbortController().signal } as never))
      .rejects.toThrowError(/agent-owned execution/u)
  })

  it('isolates a failed fund, reports an empty common set, handles a null window, and rejects bad input', async () => {
    const { first, second } = await twoSnapshots()
    const noHoldings = {
      ...second,
      code: '000004',
      name: '无持仓基金',
      raw: { ...second.raw, holdings: null },
      computed: { ...second.computed, holdings: null, style: null },
    }
    const short = {
      ...second,
      code: '000005',
      name: '短净值基金',
      raw: { ...second.raw, navTrend: second.raw.navTrend.slice(0, 1) },
    }
    const base = await mountBase('fund-compare-edge')
    bases.push(base)
    const domain = await base.ctx.storageDomain.open(fundResearchDomainSpec)
    for (const [code, snapshot] of [
      [FIXTURE_CODE, first],
      [second.code, second],
      [noHoldings.code, noHoldings],
      [short.code, short],
    ] as const) {
      await domain.table('snapshots').put(code, { code, storedAt: Date.now(), snapshot })
    }
    await domain.close()
    const plugin = await import('../src/index.ts')
    const fiber = await base.ctx.plugin(plugin as never, { offline: true } as never)
    fibers.push(fiber)
    const call = async (id: string, args: Record<string, unknown>) => {
      const batch = await base.ctx.tools.execute({
        calls: [{ type: 'tool-call', id: CallId(id), name: 'fund_compare', arguments: JSON.stringify(args) }],
        agent: base.agent,
        signal: new AbortController().signal,
      })
      return batch.results[0]?.result
    }
    const failed = await call('compare-failed-fund', { codes: [FIXTURE_CODE, second.code, '999999'] })
    expect(failed?.isError).toBe(false)
    if (failed === undefined) throw new Error('comparison result missing')
    expect((failed.value as Record<string, unknown>).failed).toEqual([expect.objectContaining({ code: '999999' })])

    const noCommon = await call('compare-no-common', { codes: [FIXTURE_CODE, noHoldings.code] })
    expect(noCommon?.isError).toBe(false)
    if (noCommon === undefined) throw new Error('comparison result missing')
    expect((noCommon.value as Record<string, unknown>).commonHoldings).toEqual([])
    const noCommonText = (noCommon.content ?? []).map(item => item.type === 'text' ? item.text : '').join('\n')
    expect(noCommonText).toContain('基金对比')

    const nullWindow = await call('compare-null-window', { codes: [FIXTURE_CODE, short.code] })
    expect(nullWindow?.isError).toBe(false)
    if (nullWindow === undefined) throw new Error('comparison result missing')
    const nullFunds = (nullWindow.value as { funds?: Array<{ window: unknown }> }).funds ?? []
    expect(nullFunds.some(fund => fund.window === null)).toBe(true)

    const allWindow = await call('compare-all-window', { codes: [FIXTURE_CODE, second.code], window: 'all' })
    expect(allWindow?.isError).toBe(false)
    if (allWindow === undefined) throw new Error('comparison result missing')
    expect((allWindow.value as Record<string, unknown>).windowKey).toBe('all')
    expect(String((allWindow.value as Record<string, unknown>).windowLabel)).toContain('成立以来')

    const invalid = await Promise.all([
      call('compare-no-codes', { codes: [] }),
      call('compare-duplicate-codes', { codes: [FIXTURE_CODE, FIXTURE_CODE] }),
      call('compare-too-many', { codes: Array.from({ length: 9 }, (_, index) => String(100000 + index)) }),
      call('compare-bad-window', { codes: [FIXTURE_CODE, second.code], window: '2y' }),
      call('compare-bad-date', { codes: [FIXTURE_CODE, second.code], asOfDate: '2024-02-30' }),
      call('compare-bad-code', { codes: [FIXTURE_CODE, 'abc'] }),
    ])
    for (const result of invalid) expect(result?.isError).toBe(true)
  })
})

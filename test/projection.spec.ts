import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SessionEvent } from '@deepseek-ai/dsh-session'
import { CallId } from './call-id.ts'
import { mountBase, unmountBase, type BaseHarness } from './harness.ts'
import { buildFixtureSnapshot, FIXTURE_CODE, loadFixtures } from './fixtures.ts'
import { fundResearchDomainSpec } from '../src/store.ts'
import {
  artifactsOf,
  fundResearchProjectionDefinition,
  type FundResearchProjectionState,
} from '../src/projection.ts'

const bases: BaseHarness[] = []
afterEach(async () => {
  await Promise.all(bases.splice(0).map(base => unmountBase(base)))
})

const call = (name: string, callId: string, seq: number, time: number): SessionEvent => ({
  type: 'tool/call',
  seq,
  time,
  data: { turn: 1, step: 1, callId, name, arguments: '{}' },
} as unknown as SessionEvent)

const result = (callId: string, meta: unknown, seq: number, time: number): SessionEvent => ({
  type: 'tool/result',
  seq,
  time,
  data: {
    turn: 1,
    step: 1,
    message: { role: 'tool', source: { kind: 'tool', callId }, toolCallId: callId },
    meta,
  },
} as unknown as SessionEvent)

describe('fundResearch session projection', () => {
  it('turns the tool presentation meta into bounded artifacts', () => {
    expect(artifactsOf({ kind: 'sealed', code: '161725', name: '招商中证白酒', version: 'v', reportPath: 'r.md', manifestPath: 'm.json', asOfDate: null, gaps: ['quotes'] }, 5)).toEqual([
      expect.objectContaining({ kind: 'report', code: '161725', name: '招商中证白酒', version: 'v', reportPath: 'r.md', manifestPath: 'm.json', asOfDate: null, gaps: ['quotes'] }),
    ])
    const summary = artifactsOf({
      kind: 'summary',
      count: 2,
      failed: 1,
      funds: [
        { code: '161725', name: 'A', reportPath: 'a/report.md', gaps: ['quotes'], error: null },
        { code: '000001', name: 'B', reportPath: null, gaps: [], error: 'failed' },
      ],
    }, 6)
    expect(summary.map(artifact => artifact.kind)).toEqual(['summary', 'report'])
    expect(summary[0]).toMatchObject({ count: 2, failed: 1 })
    expect(summary[1]).toMatchObject({ code: '161725', reportPath: 'a/report.md' })
    expect(artifactsOf({ kind: 'comparison', reportPath: 'compare/report.md', version: 'v', windowLabel: '近1年', failed: [{ code: 'x' }], funds: [{ code: '161725' }, { code: '000001' }], gaps: [] }, 7)[0]).toMatchObject({ kind: 'comparison', title: '基金对比 161725 / 000001', windowLabel: '近1年' })
    expect(artifactsOf({ kind: 'portfolio', reportPath: 'portfolio/report.md', version: 'v', windowLabel: '3y', funds: [{ code: '161725', weight: 0.6 }], gaps: [] }, 8)[0]).toMatchObject({ kind: 'portfolio', title: '基金组合 161725@0.6', windowLabel: '3y' })
    expect(artifactsOf({ kind: 'snapshot', code: '161725', name: 'A', version: 'v', cardPath: 'card.md', gaps: [] }, 9)[0]).toMatchObject({ kind: 'snapshot', reportPath: 'card.md' })
    expect(artifactsOf({ kind: 'search', query: '白酒', count: 3 }, 10)[0]).toMatchObject({ kind: 'search', title: '搜索 白酒', count: 3 })
    expect(artifactsOf({ kind: 'background', jobId: 'fund-report-x' }, 11)[0]).toMatchObject({ kind: 'background', jobId: 'fund-report-x' })
    expect(artifactsOf({ kind: 'unknown' }, 12)).toEqual([])
    expect(artifactsOf(null, 13)).toEqual([])
    expect(artifactsOf({ kind: 'sealed' }, 14)[0]).toMatchObject({ title: '基金研究报告', gaps: [] })
    expect(artifactsOf({ kind: 'sealed', code: '161725', asOfDate: '2025-01-01', gaps: ['a', 2] }, 15)[0]).toMatchObject({ title: '报告 161725', asOfDate: '2025-01-01', gaps: ['a'] })
    expect(artifactsOf({ kind: 'summary' }, 16)[0]).toMatchObject({ kind: 'summary', title: '基金研究汇总（0 只）', failed: 0 })
    expect(artifactsOf({ kind: 'comparison' }, 17)[0]).toMatchObject({ kind: 'comparison', title: '基金对比' })
    expect(artifactsOf({ kind: 'portfolio' }, 18)[0]).toMatchObject({ kind: 'portfolio', title: '基金组合' })
    expect(artifactsOf({ kind: 'snapshot' }, 19)[0]).toMatchObject({ kind: 'snapshot', title: '快照' })
    expect(artifactsOf({ kind: 'search' }, 20)[0]).toMatchObject({ kind: 'search', title: '搜索 ', count: 0 })
    expect(artifactsOf({ kind: 'background' }, 21)[0]).toMatchObject({ kind: 'background', title: '后台任务' })
  })

  it('folds tool call/result pairs, ignores foreign calls, caches the view, and caps the artifact list', () => {
    const definition = fundResearchProjectionDefinition
    let state = definition.init()
    expect(state.pending).toEqual({})
    const foreign = definition.apply(state, call('other_tool', 'c0', 1, 1))
    expect(foreign).toBe(state)
    const unknownResult = definition.apply(state, result('missing', { kind: 'sealed' }, 2, 2))
    expect(unknownResult).toBe(state)
    state = definition.apply(state, call('fund_research', 'c1', 3, 3))
    expect(state.pending.c1).toBe(true)
    state = definition.apply(state, call('fund_research', 'c1', 4, 4))
    expect(state.pending.c1).toBe(true)
    state = definition.apply(state, result('c1', {
      kind: 'sealed',
      code: '161725',
      name: 'A',
      version: 'v',
      reportPath: 'a/report.md',
      manifestPath: 'a/manifest.json',
      asOfDate: null,
      gaps: [],
    }, 5, 5))
    expect(state.pending.c1).toBeUndefined()
    expect(state.artifacts).toHaveLength(1)
    expect(state.counts.reports).toBe(1)
    const view = definition.wire.view(state)
    expect(definition.wire.view(state)).toBe(view)
    expect(definition.wire.viewSchema.parse(view)).toEqual(view)
    expect(definition.stateSchema.parse(state)).toEqual(state)

    for (let index = 0; index < 35; index++) {
      const callId = `c-${index}`
      state = definition.apply(state, call('fund_snapshot', callId, 10 + index * 2, 10 + index * 2))
      state = definition.apply(state, result(callId, { kind: 'snapshot', code: `0000${index % 10}`, name: `F${index}`, version: 'v', cardPath: `card-${index}.md`, gaps: [] }, 11 + index * 2, 11 + index * 2))
    }
    expect(state.artifacts).toHaveLength(30)
    expect(state.counts.snapshots).toBe(35)
    expect(state.artifacts.at(-1)?.title).toContain('F34')
  })

  it('counts every artifact kind and folds metadata-free variants', () => {
    const definition = fundResearchProjectionDefinition
    let state = definition.init()
    const entries: Array<[string, string, unknown]> = [
      ['fund_search', 's', { kind: 'search', query: '白酒', count: 2 }],
      ['fund_compare', 'c', { kind: 'comparison', reportPath: 'c/report.md', funds: [{ code: 'A' }] }],
      ['fund_portfolio', 'p', { kind: 'portfolio', reportPath: 'p/report.md', funds: [] }],
      ['fund_snapshot', 'n', { kind: 'snapshot', code: 'A', name: 'B' }],
      ['fund_research', 'b', { kind: 'background', jobId: 'job-1' }],
      ['fund_search', 'missing', undefined],
    ]
    for (const [tool, callId, meta] of entries) {
      state = definition.apply(state, call(tool, callId, 1, 1))
      state = definition.apply(state, result(callId, meta, 2, 2))
    }
    expect(state.counts).toMatchObject({ searches: 1, comparisons: 1, portfolios: 1, snapshots: 1, backgrounds: 1 })
    expect(state.artifacts.map(artifact => artifact.kind)).toEqual(['search', 'comparison', 'portfolio', 'snapshot', 'background'])
    expect(state.pending).toEqual({})
  })

  it('removes a pending call when the result has no usable meta', () => {
    const definition = fundResearchProjectionDefinition
    let state: FundResearchProjectionState = definition.init()
    state = definition.apply(state, call('fund_search', 'c1', 1, 1))
    const next = definition.apply(state, result('c1', undefined, 2, 2))
    expect(next.pending).toEqual({})
    expect(next.artifacts).toEqual([])
    expect(next).not.toBe(state)
  })

  it('registers on the real session projection service and folds a tool result', async () => {
    const base = await mountBase('fund-projection')
    bases.push(base)
    const domain = await base.ctx.storageDomain.open(fundResearchDomainSpec)
    const snapshot = buildFixtureSnapshot(await loadFixtures())
    await domain.table('snapshots').put(FIXTURE_CODE, { code: FIXTURE_CODE, storedAt: Date.now(), snapshot })
    await domain.close()
    const plugin = await import('../src/index.ts')
    const fiber = await base.ctx.plugin(plugin as never, { offline: true } as never)
    try {
      const batch = await base.ctx.tools.execute({
        calls: [{ type: 'tool-call', id: CallId('fund-projection-call'), name: 'fund_research', arguments: JSON.stringify({ code: FIXTURE_CODE }) }],
        agent: base.agent,
        log: { turn: 1, step: 1 },
        signal: new AbortController().signal,
      })
      expect(batch.results[0]?.result.isError).toBe(false)
      await vi.waitFor(() => {
        const view = base.ctx.sessionProjections.getProjections(base.session, ['fundResearch']).values.fundResearch
        expect(view?.artifacts.some(artifact => artifact.kind === 'report' && artifact.code === FIXTURE_CODE)).toBe(true)
      }, { timeout: 5_000 })
    } finally {
      await fiber.dispose()
    }
  })
})

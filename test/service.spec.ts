import { CallId } from './call-id.ts'
import { afterEach, describe, expect, it } from 'vitest'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { mountBase, unmountBase, type BaseHarness } from './harness.ts'
import { buildFixtureSnapshot, FIXTURE_CODE, loadFixtures } from './fixtures.ts'
import { fundResearchDomainSpec } from '../src/store.ts'
import { resolveConfig } from '../src/config.ts'
import { listFundReports } from '../src/reports.ts'

interface RegisteredCommand {
  name: string
  description: string
  handler: (invocation: { agent: BaseHarness['agent'], rawInput: string, signal?: AbortSignal }) => Promise<{ kind: string, text: string }>
}

const fibers: Array<{ dispose(): Promise<void> }> = []
const bases: BaseHarness[] = []
const temporaryDirs: string[] = []
afterEach(async () => {
  await Promise.all(fibers.splice(0).map(fiber => fiber.dispose()))
  await Promise.all(bases.splice(0).map(base => unmountBase(base)))
  await Promise.all(temporaryDirs.splice(0).map(dir => rm(dir, { recursive: true, force: true })))
})

async function mountWithArtifacts(): Promise<{ base: BaseHarness, commands: RegisteredCommand[] }> {
  const base = await mountBase('fund-service')
  bases.push(base)
  const commands: RegisteredCommand[] = []
  base.ctx.provide('commands' as never, {
    register: (definition: RegisteredCommand) => {
      commands.push(definition)
      return () => undefined
    },
  } as never)
  const domain = await base.ctx.storageDomain.open(fundResearchDomainSpec)
  const snapshot = buildFixtureSnapshot(await loadFixtures())
  await domain.table('snapshots').put(FIXTURE_CODE, { code: FIXTURE_CODE, storedAt: Date.now(), snapshot })
  await domain.close()

  const plugin = await import('../src/index.ts')
  const fiber = await base.ctx.plugin(plugin as never, { offline: true } as never)
  fibers.push(fiber)
  const batch = await base.ctx.tools.execute({
    calls: [{ type: 'tool-call', id: CallId('fund-service-call'), name: 'fund_research', arguments: JSON.stringify({ code: FIXTURE_CODE }) }],
    agent: base.agent,
    signal: new AbortController().signal,
  })
  expect(batch.results[0]?.result.isError).toBe(false)
  return { base, commands }
}

describe('read-only service and command', () => {
  it('exposes ctx.fundResearch over the sealed workspace artifacts', async () => {
    const { base } = await mountWithArtifacts()
    const service = base.ctx.get('fundResearch')
    expect(service).toBeDefined()
    if (service === undefined) return
    const reports = await service.listReports(base.workspace)
    expect(reports).toHaveLength(1)
    expect(reports[0]?.code).toBe(FIXTURE_CODE)
    expect(reports[0]?.name).toContain('招商中证白酒')
    expect(reports[0]?.reportPath).toContain('fund-reports')
    const headline = await service.latestHeadline(base.workspace, FIXTURE_CODE)
    expect(headline?.code).toBe(FIXTURE_CODE)
    expect(headline?.latestNav).toBeGreaterThan(0)
    const snapshot = await service.latestSnapshot(base.workspace, FIXTURE_CODE)
    expect(snapshot?.code).toBe(FIXTURE_CODE)
  })

  it('registers /fund-research and lists the sealed report without a model message', async () => {
    const { base, commands } = await mountWithArtifacts()
    const command = commands.find(entry => entry.name === 'fund-research')
    expect(command).toBeDefined()
    if (command === undefined) return
    const listed = await command.handler({ agent: base.agent, rawInput: 'list', signal: new AbortController().signal })
    expect(listed.kind).toBe('success')
    expect(listed.text).toContain(FIXTURE_CODE)
    expect(listed.text).toContain('report.md')
    const latest = await command.handler({ agent: base.agent, rawInput: 'latest 161725', signal: new AbortController().signal })
    expect(latest.kind).toBe('success')
    expect(latest.text).toContain('最新净值')
    expect(latest.text).toContain('报告：')
  })

  it('handles headline, filtering, empty result, invalid input, and a missing fund', async () => {
    const { base, commands } = await mountWithArtifacts()
    const command = commands.find(entry => entry.name === 'fund-research')
    expect(command).toBeDefined()
    if (command === undefined) return
    const headline = await command.handler({ agent: base.agent, rawInput: 'headline 161725', signal: new AbortController().signal })
    expect(headline.kind).toBe('success')
    expect(headline.text).toContain('最新净值')
    const listed = await command.handler({ agent: base.agent, rawInput: 'list 招商', signal: new AbortController().signal })
    expect(listed.text).toContain(FIXTURE_CODE)
    const missingFilter = await command.handler({ agent: base.agent, rawInput: 'list nomatch', signal: new AbortController().signal })
    expect(missingFilter.text).toContain('No sealed fund report matches')
    const invalid = await command.handler({ agent: base.agent, rawInput: 'bogus', signal: new AbortController().signal })
    expect(invalid.kind).toBe('error')
    const invalidCode = await command.handler({ agent: base.agent, rawInput: 'latest abc', signal: new AbortController().signal })
    expect(invalidCode.kind).toBe('error')
    const missing = await command.handler({ agent: base.agent, rawInput: 'latest 000001', signal: new AbortController().signal })
    expect(missing.kind).toBe('success')
    expect(missing.text).toContain('No sealed snapshot found')
    const service = base.ctx.get('fundResearch')
    expect(await service?.latestHeadline(base.workspace, '000001')).toBeNull()
    expect(await service?.latestSnapshot(base.workspace, '000001')).toBeNull()
  })
})

describe('report listing fallbacks', () => {
  it('reads names/gaps from the manifest and degrades missing or malformed manifests', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'fund-list-'))
    temporaryDirs.push(dir)
    const root = path.join(dir, 'fund-reports')
    await mkdir(path.join(root, '111111', '20260101-000000'), { recursive: true })
    await mkdir(path.join(root, '222222', '20260101-000000'), { recursive: true })
    await mkdir(path.join(root, '333333', '20260101-000000'), { recursive: true })
    await writeFile(path.join(root, '111111', '20260101-000000', 'manifest.json'), JSON.stringify({ name: '测试基金', gaps: ['holdings', 42] }))
    await writeFile(path.join(root, '222222', '20260101-000000', 'manifest.json'), 'not-json')
    const record = (code: string, sealedAt: number): string => JSON.stringify({
      schema: 'dsh-fund-research/tracking@v1',
      code,
      snapshotSha256: '0'.repeat(64),
      quotesSha256: '0'.repeat(64),
      reportSha256: '1'.repeat(64),
      version: '20260101-000000',
      sealedAt,
      recordedAt: sealedAt,
      comparison: {
        asOf: null,
        latestNav: 1,
        latestNavDate: '2025-01-01',
        navFirstDate: '2024-01-01',
        navLastDate: '2025-01-01',
        navPoints: 2,
        latestScaleYi: null,
        latestScaleDate: null,
        topHoldings: [],
        topHoldingAsOf: null,
      },
    })
    await writeFile(path.join(root, '.tracking.jsonl'), [record('111111', 10), record('222222', 20), record('333333', 30), record('444444', 40), 'not-json'].join('\n'))
    const config = resolveConfig({})
    const all = await listFundReports(config, dir, 20, '')
    expect(all.map(report => report.code)).toEqual(['444444', '333333', '222222', '111111'])
    expect(all.find(report => report.code === '111111')?.name).toBe('测试基金')
    expect(all.find(report => report.code === '111111')?.gaps).toEqual(['holdings'])
    expect(all.find(report => report.code === '222222')?.name).toBeNull()
    const filtered = await listFundReports(config, dir, 20, '测试')
    expect(filtered.map(report => report.code)).toEqual(['111111'])
    expect(await listFundReports(config, dir, 0)).toHaveLength(1)
    expect(await listFundReports(config, dir, 1000)).toHaveLength(4)
    expect(await listFundReports(config, path.join(dir, 'empty'), 20, '')).toEqual([])
  })
})

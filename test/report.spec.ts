/**
 * Report assembly suite: section rendering from the fixture snapshot, explicit
 * gap declarations, the traceability appendix, and the versioned seal
 * (snapshot.json + report.md + manifest.json with consistent hashes).
 * @module dsh-fund-research/test/report.spec
 */

import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildBody, assembleAppendix, sealReport, sealSnapshot, versionStamp, DISCLAIMER } from '../src/report.ts'
import { builtinVerifyCitations } from '../src/verify-bridge.ts'
import { sha256Of } from '../src/sources/eastmoney.ts'
import { managerMetrics } from '../src/metrics/manager.ts'
import { buildFixtureSnapshot, loadFixtures } from './fixtures.ts'

describe('buildBody', () => {
  it('renders every default section with trace rows for key numbers', async () => {
    const snapshot = buildFixtureSnapshot(await loadFixtures())
    const body = buildBody(snapshot)
    expect(body.markdown).toContain('# 招商中证白酒')
    expect(body.markdown).toContain('## 业绩拆解')
    expect(body.markdown).toContain('## 持仓穿透')
    expect(body.markdown).toContain('## 风格归因')
    expect(body.markdown).toContain('## 经理画像')
    expect(body.markdown).toContain('## 风险与缺口声明')
    expect(body.markdown).toContain('## 免责声明')
    expect(body.markdown).toContain('### 规模与仓位趋势')
    expect(body.markdown).toContain('### 历任经理')
    expect(body.markdown).toContain('### 在管基金')
    expect(body.markdown).toContain('数据源评价')
    expect(body.markdown).toContain('charts/nav.svg')
    expect(body.markdown).toContain('charts/holdings.svg')
    expect(body.citations.length).toBeGreaterThan(15)
    // Every citation path is rooted in the snapshot document.
    for (const citation of body.citations) {
      expect(citation.path).toMatch(/^(raw|computed|parameters)\./u)
    }
    // Displayed numbers beyond the original key set are also traceable.
    expect(body.citations.some(citation => citation.id === 'holdings.rows[0].marketValue10k')).toBe(true)
    expect(body.citations.some(citation => citation.id === 'overview.feeRate')).toBe(true)
    expect(body.citations.some(citation => citation.id === 'style.rows[0].peDynamic')).toBe(true)
    expect(body.citations.some(citation => citation.id === 'benchmark.rows[0].fundPct')).toBe(true)
    expect(body.citations.some(citation => citation.id === 'manager.managedFunds[0].returnPct')).toBe(true)
    expect(body.citations.some(citation => citation.id.startsWith('overview.assetAllocation.stockPct['))).toBe(true)
  })

  it('states that asOf truncates only the NAV series and declares the look-ahead caveat', async () => {
    const snapshot = { ...buildFixtureSnapshot(await loadFixtures()), asOf: '2024-06-30' }
    const body = buildBody(snapshot)
    expect(body.markdown).toContain('净值序列仅按 2024-06-30 截断')
    expect(body.markdown).toContain('为采集日快照，可能晚于截点')
    expect(body.markdown).toContain('历史回看时请自行核对时点')
    expect(body.markdown).not.toContain('仅采用不晚于')
    const appendix = assembleAppendix(body.citations, {
      engine: 'builtin-fallback',
      result: { results: [] },
    }, snapshot)
    expect(appendix).toContain('净值序列仅按 2024-06-30 截断')
    expect(appendix).toContain('为采集日（')
    expect(appendix).not.toContain('仅采用不晚于')
  })

  it('renders N/A for a missing published profit value and emits no trace row for it', async () => {
    const snapshot = buildFixtureSnapshot(await loadFixtures())
    const gapped = {
      ...snapshot,
      computed: {
        ...snapshot.computed,
        manager: {
          ...snapshot.computed.manager,
          profitComparison: [
            { label: '任期收益', valuePct: 56.04 },
            { label: '同类平均', valuePct: null },
          ],
        },
      },
    }
    const body = buildBody(gapped)
    expect(body.markdown).toContain('同类平均 N/A（数据源未给出）')
    expect(body.citations.some(citation => citation.label === '盈利对比·同类平均')).toBe(false)

    const missingBenchmark = {
      ...snapshot,
      raw: {
        ...snapshot.raw,
        manager: { ...snapshot.raw.manager, profitCategories: ['任期收益', '同类平均'], profitValues: [56.04] },
      },
      computed: {
        ...snapshot.computed,
        manager: { ...snapshot.computed.manager, profitComparison: [{ label: '任期收益', valuePct: 56.04 }, { label: '同类平均', valuePct: null }] },
        benchmark: { tenureReturnPct: 56.04, rows: [], peerRank: { managedFundCount: 0, beatPeerCount: 0, avgRank: null, avgTotal: null } },
      },
    }
    const benchmarkBody = buildBody(missingBenchmark)
    expect(benchmarkBody.markdown).toContain('未生成对应的基准对比行')
    expect(benchmarkBody.markdown).not.toContain('| 同类平均 | 0.00%')
  })

  it('declares gaps instead of inventing holdings when the source failed', async () => {
    const snapshot = buildFixtureSnapshot(await loadFixtures())
    const gapped = {
      ...snapshot,
      raw: { ...snapshot.raw, holdings: null },
      computed: { ...snapshot.computed, holdings: null, style: null },
      gaps: ['holdings', 'quotes'],
    }
    const body = buildBody(gapped)
    expect(body.markdown).toContain('数据缺口')
    expect(body.markdown).not.toContain('| 1 | 600519 |')
  })

  it('renders only the requested sections', async () => {
    const snapshot = buildFixtureSnapshot(await loadFixtures())
    const body = buildBody(snapshot, ['overview', 'disclaimer'])
    expect(body.markdown).toContain('研究报告')
    expect(body.markdown).toContain('免责声明')
    expect(body.markdown).not.toContain('## 业绩拆解')
    expect(body.renderedSections).toEqual(['overview', 'disclaimer'])
  })

  it('declares the missing previous-quarter details instead of inventing a comparison', async () => {
    const snapshot = buildFixtureSnapshot(await loadFixtures())
    const noPrevious = {
      ...snapshot,
      raw: {
        ...snapshot.raw,
        holdings: { ...snapshot.raw.holdings!, previousRows: [], previousAsOf: null },
      },
      computed: {
        ...snapshot.computed,
        holdings: { ...snapshot.computed.holdings!, quarterCompare: null },
      },
    }
    const body = buildBody(noPrevious)
    expect(body.markdown).toContain('上期持仓：数据源未提供可对比的上期明细，本版缺口。')
  })

  it('declares the manager-tenure gap when the F10 manager page is a gap', async () => {
    const snapshot = buildFixtureSnapshot(await loadFixtures())
    const gapped = {
      ...snapshot,
      raw: { ...snapshot.raw, managerHistory: null },
      computed: { ...snapshot.computed, manager: managerMetrics(snapshot.raw.manager, null) },
      gaps: [...snapshot.gaps, 'managerHistory'],
    }
    const body = buildBody(gapped)
    expect(body.markdown).toContain('**数据缺口**：本基金任职沿革数据源（F10 经理页）本次不可用，任职起始/任期回报不编造。')
  })
})

describe('appendix + seal', () => {
  it('verifies every citation against the sealed snapshot and seals consistent hashes', async () => {
    const snapshot = buildFixtureSnapshot(await loadFixtures())
    const dir = await mkdtemp(path.join(tmpdir(), 'fund-report-'))
    try {
      const body = buildBody(snapshot)
      const versionDir = path.join(dir, snapshot.code, versionStamp(1_755_600_000_000))
      const sealedSnap = await sealSnapshot(snapshot, versionDir)

      const outcome = {
        engine: 'builtin-fallback' as const,
        result: await builtinVerifyCitations({
          dataset: sealedSnap.path,
          citations: body.citations.map(c => ({ id: c.id, path: c.path, value: c.value, tolerance: c.tolerance })),
        }),
      }
      // Every citation of the fixture snapshot verifies or is honestly explained.
      const statuses = outcome.result.results.map(r => r.status)
      expect(statuses.every(s => s === 'verified')).toBe(true)

      const appendix = assembleAppendix(body.citations, outcome, snapshot)
      expect(appendix).toContain('数字回溯表')
      expect(appendix).toContain('builtin-fallback')
      expect(appendix).toContain('| 最新单位净值 |')

      const markdown = `${body.markdown}\n\n${appendix}\n`
      const seal = await sealReport(snapshot, markdown, {
        reportRootAbs: dir,
        workspaceRoot: dir,
        outcome,
        snapshotSha256: sealedSnap.sha256,
        now: 1_755_600_000_000,
        generator: 'dsh-fund-research@test',
      })
      expect(seal.version).toBe(versionStamp(1_755_600_000_000))

      const reportText = await readFile(seal.reportPathAbs, 'utf8')
      expect(sha256Of(reportText)).toBe(seal.manifest.reportSha256)
      expect(reportText).toContain(DISCLAIMER)

      const manifestText = await readFile(seal.manifestPathAbs, 'utf8')
      const manifest = JSON.parse(manifestText) as Record<string, unknown>
      expect(sha256Of(manifestText)).toBe(seal.manifestSha256)
      expect(manifest.snapshotSha256).toBe(sealedSnap.sha256)
      expect(manifest.gaps).toEqual([])
      expect(manifest.verifyEngine).toBe('builtin-fallback')
      expect(seal.manifest.charts).toHaveLength(5)
      for (const chart of seal.manifest.charts) {
        const chartPath = path.join(versionDir, chart.file)
        expect(existsSync(chartPath)).toBe(true)
        expect(sha256Of(await readFile(chartPath, 'utf8'))).toBe(chart.sha256)
      }
      expect(reportText).toContain('charts/nav.svg')

      // Relative paths are workspace-relative with forward slashes.
      expect(seal.reportPathRel).toMatch(/^161725\/\d{8}-\d{6}\/report\.md$/u)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})

describe('versionStamp', () => {
  it('formats UTC YYYYMMDD-HHmmss', () => {
    expect(versionStamp(1_755_600_000_000)).toMatch(/^\d{8}-\d{6}$/u)
  })
})

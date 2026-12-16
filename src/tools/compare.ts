/**
 * The `fund_compare` tool: acquire (or reuse) snapshots for two to eight funds,
 * align them on a common date, compute aligned-window metrics and top-holding
 * overlap, and seal a versioned comparison directory with the full snapshots.
 * Research only — no recommendation. Deterministic computations; failures are
 * isolated per fund and declared.
 * @module dsh-fund-research/tools/compare
 */

import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { FundSnapshot } from '../model.ts'
import type { FundHeadline } from '../headline.ts'
import {
  COMPARISON_WINDOWS,
  compareSnapshots,
  type CommonHolding,
  type ComparisonWindow,
  type ComparisonWindowKey,
} from '../comparison.ts'
import { acquireSnapshot, parseAsOfDate } from '../sources/snapshot.ts'
import { sha256Of } from '../sources/eastmoney.ts'
import { versionStamp } from '../report.ts'
import { FUND_COMPARE_SCHEMA } from './compare-schema.ts'
import { BACKGROUND_VALUE_SCHEMA, startBackgroundJob, type BackgroundValue } from './background.ts'
import { assertFundCode, reportRootOf, resolveWorkspaceOf, type ToolDeps } from './shared.ts'

/** The background-job kind this producer registers (declaration-merged into JobKindMap). */
export const FUND_COMPARE_JOB_KIND = 'fund-compare' as const

declare module '@deepseek-ai/dsh-jobs' {
  interface JobKindMap {
    'fund-compare': typeof FUND_COMPARE_JOB_KIND
  }
}

/** One successful fund in the canonical comparison value. */
export interface FundCompareValueFund {
  code: string
  name: string
  /** Workspace-relative path of the sealed per-fund snapshot copy. */
  snapshotPath: string
  snapshotSha256: string
  live: boolean
  gaps: string[]
  headline: FundHeadline
  window: ComparisonWindow | null
}

/** Canonical value of one `fund_compare` call. */
export interface FundCompareValue {
  kind: 'comparison'
  version: string
  reportPath: string
  dataPath: string
  manifestPath: string
  reportSha256: string
  dataSha256: string
  manifestSha256: string
  commonEndDate: string
  windowKey: ComparisonWindowKey
  windowLabel: string
  asOfDate: string | null
  funds: FundCompareValueFund[]
  commonHoldings: CommonHolding[]
  gaps: string[]
  failed: Array<{ code: string, error: string }>
}

/** One internal comparison artifact fund. */
interface ArtifactFund {
  code: string
  name: string
  snapshotFile: string
  snapshotSha256: string
  live: boolean
  gaps: string[]
  headline: FundHeadline
  window: ComparisonWindow | null
}

/** The sealed `comparison.json` artifact. */
interface ComparisonArtifact {
  schema: 'dsh-fund-research/compare@v1'
  version: string
  generatedAt: number
  asOf: string | null
  riskFreeRate: number
  commonEndDate: string
  window: { key: ComparisonWindowKey, label: string }
  funds: ArtifactFund[]
  commonHoldings: CommonHolding[]
  alignmentGaps: string[]
  failed: Array<{ code: string, error: string }>
}

/** Percent formatter for comparison reports. */
function pct(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : `${value}%`
}

/** Render the human comparison report. */
function renderCompareReport(artifact: ComparisonArtifact, reportFile: string, dataFile: string, manifestFile: string): string {
  const lines: string[] = [
    '# 多基金对比研究',
    '',
    '> 仅供研究参考，不构成投资建议。共同重仓与对齐窗口均为描述性统计，不代表配置建议。',
    '',
    `- 对齐截止日：**${artifact.commonEndDate}**（取所有成功基金最新净值日期的较早者）`,
    `- 对比窗口：**${artifact.window.label}**（按各基金在该窗口内的净值计算）`,
    `- 无风险利率：${artifact.riskFreeRate}（配置项）`,
    `- asOf 截点：${artifact.asOf ?? '无'}`,
    '',
    '## 对齐窗口业绩',
    '',
    '| 基金 | 代码 | 区间 | 交易日 | 区间收益 | 年化收益 | 年化波动 | 最大回撤 | Sharpe |',
    '|---|---|---|---|---|---|---|---|---|',
  ]
  for (const fund of artifact.funds) {
    const w = fund.window
    lines.push(`| ${fund.name} | ${fund.code} | ${w === null ? '数据不足' : `${w.start} ~ ${w.end}`} | ${w?.days ?? '—'} | ${pct(w?.periodReturnPct)} | ${pct(w?.annualizedReturnPct)} | ${pct(w?.volatilityPct)} | ${pct(w?.maxDrawdownPct)} | ${w?.sharpe ?? '—'} |`)
  }
  lines.push(
    '',
    '## 最新概况（各基金采集日口径）',
    '',
    '| 基金 | 代码 | 最新净值 | 净值日期 | 规模（亿） | 经理 | 前三大重仓 |',
    '|---|---|---|---|---|---|---|',
  )
  for (const fund of artifact.funds) {
    const h = fund.headline
    const top3 = h.holdings === null || h.holdings.top.length === 0
      ? '—'
      : h.holdings.top.slice(0, 3).map(row => `${row.name} ${row.navPct}%`).join('、')
    lines.push(`| ${h.name} | ${h.code} | ${h.latestNav} | ${h.latestDate} | ${h.latestScaleYi ?? '—'} | ${h.manager.name || '—'} | ${top3} |`)
  }
  lines.push(
    '',
    '## 共同重仓（各基金前十大重仓中，至少两只基金持有的股票）',
    '',
  )
  if (artifact.commonHoldings.length === 0) {
    lines.push('**数据缺口**：没有找到至少两只基金共同持有的前十大重仓股票；或相关基金的持仓源失败。')
  } else {
    lines.push('| 股票 | 代码 | 持有基金数 | 前十大持仓权重合计（百分点） | 明细 |', '|---|---|---|---|---|')
    for (const holding of artifact.commonHoldings) {
      lines.push(`| ${holding.name} | ${holding.code} | ${holding.funds} | ${holding.combinedNavPct} | ${holding.perFund.map(row => `${row.code}:${row.navPct}%`).join('、')} |`)
    }
    lines.push('', '注：权重合计为各基金前十大重仓 NAV 权重的直接相加，不是组合穿透后的实际仓位；未进入前十大重仓的持仓不在统计内。')
  }
  lines.push('', '## 数据缺口与失败项', '')
  const gapLines: string[] = []
  for (const fund of artifact.funds) {
    if (fund.gaps.length > 0) gapLines.push(`- ${fund.code} ${fund.name}：${fund.gaps.join('、')}`)
  }
  for (const gap of artifact.alignmentGaps) gapLines.push(`- 对齐窗口：${gap}`)
  for (const failure of artifact.failed) gapLines.push(`- ${failure.code}（失败）：${failure.error}`)
  lines.push(gapLines.length === 0 ? '未声明数据缺口或失败项。' : gapLines.join('\n'))
  lines.push(
    '',
    '## 数据源与可重算路径',
    '',
    `- 本报告：${reportFile}`,
    `- 机器数据：${dataFile}（含各基金完整 headline 与对齐窗口结果）`,
    `- 对比清单：${manifestFile}（含所有快照与报告哈希）`,
    '',
  )
  for (const fund of artifact.funds) {
    lines.push(`- ${fund.code} ${fund.name}：snapshots/${fund.code}.json，sha256 ${fund.snapshotSha256}`)
  }
  lines.push(
    '',
    '## 统计口径',
    '',
    '- 对齐窗口的起止日期来自各基金截断后的日净值序列；不同基金可能因停牌/缺失净值而略有差异。',
    '- 区间收益按首尾净值复利，年化收益按自然日，年化波动率按日收益标准差 × √250，Sharpe 使用配置的无风险利率。',
    '- 最大回撤为窗口内峰值到谷底的最大跌幅。',
    '- 共同持仓仅基于各基金公开披露的前十大重仓，不代表完整持仓；持仓披露存在季度滞后。',
    '',
    '> 仅供研究参考，不构成投资建议。历史业绩不预示未来表现。',
  )
  return `${lines.join('\n')}\n`
}

/** Render the model-facing comparison summary. */
function renderCompareValue(value: FundCompareValue): string {
  const lines = [
    `基金对比 ${value.funds.map(fund => fund.code).join(' / ')} — 仅供研究参考，不构成投资建议`,
    `对齐截止 ${value.commonEndDate}，窗口 ${value.windowLabel}；报告 ${value.reportPath}`,
  ]
  for (const fund of value.funds) {
    const w = fund.window
    lines.push(`- ${fund.code} ${fund.name}：${w === null ? '窗口数据不足' : `${w.label} ${w.periodReturnPct}% / 最大回撤 ${w.maxDrawdownPct}% / Sharpe ${w.sharpe}`}`)
  }
  if (value.commonHoldings.length > 0) {
    lines.push(`共同重仓：${value.commonHoldings.slice(0, 5).map(holding => `${holding.name}(${holding.funds}只)`).join('、')}`)
  }
  if (value.gaps.length > 0) lines.push(`数据缺口：${value.gaps.join('、')}`)
  if (value.failed.length > 0) lines.push(`失败项：${value.failed.map(failure => `${failure.code}（${failure.error}）`).join('、')}`)
  return lines.join('\n')
}

/** Render either a completed comparison or the background-job handle. */
function renderCompareOutput(value: FundCompareValue | BackgroundValue): string {
  if (value.kind === 'background') return `fund_compare 后台任务已启动（jobId ${value.jobId}）；完成后读取 job 输出。`
  return renderCompareValue(value)
}

/** Compact metric view used by the browser comparison card. */
function cardWindow(window: ComparisonWindow | null) {
  return window === null
    ? null
    : {
        label: window.label,
        periodReturnPct: window.periodReturnPct,
        maxDrawdownPct: window.maxDrawdownPct,
        sharpe: window.sharpe,
      }
}

/**
 * Build the `fund_compare` tool definition.
 * @param deps - shared tool dependencies.
 * @returns the registry-ready tool definition.
 */
export function buildCompareTool(deps: ToolDeps) {
  return defineTool({
    name: 'fund_compare',
    description: 'Compare two to eight Chinese public funds over one common aligned window (1y/3y/all): acquire or reuse each sealed snapshot, compute aligned returns/volatility/max drawdown/Sharpe and top-10 common holdings, and seal a versioned comparison directory with the full snapshots and hashes. Per-fund failures and data gaps are declared. Set background: true to run as a background job. Research only — not investment advice.',
    parameters: {
      codes: { type: 'array', items: { type: 'string' }, description: 'Two to eight six-digit fund codes to compare.', required: true },
      window: { type: 'string', enum: ['1y', '3y', 'all'], description: 'Aligned lookback window (1y, 3y, or all available history). Default 1y.' },
      offline: { type: 'boolean', description: 'Read snapshots from the storage domain/disk only (no network). Defaults to the plugin config.' },
      asOfDate: { type: 'string', description: 'ISO 8601 date (YYYY-MM-DD) cutoff: only NAV points on or before it are used. Empty = no cutoff. Future dates fail loudly.' },
      background: { type: 'boolean', description: 'Run as a background job (returns a job id handle). Default false.' },
    },
    output: {
      schema: { oneOf: [FUND_COMPARE_SCHEMA, BACKGROUND_VALUE_SCHEMA] },
      render: (_args, value) => [{ type: 'text', text: renderCompareOutput(value as FundCompareValue | BackgroundValue) }],
      presentationMeta: (_args, value) => {
        if ((value as FundCompareValue | BackgroundValue).kind === 'background') {
          const running = value as BackgroundValue
          return { kind: 'background', jobId: running.jobId } as unknown as JsonValue
        }
        const current = value as FundCompareValue
        return {
          kind: 'comparison',
          version: current.version,
          reportPath: current.reportPath,
          manifestPath: current.manifestPath,
          commonEndDate: current.commonEndDate,
          windowKey: current.windowKey,
          windowLabel: current.windowLabel,
          asOfDate: current.asOfDate,
          failed: current.failed,
          gaps: current.gaps,
          funds: current.funds.map(fund => ({
            code: fund.code,
            name: fund.name,
            snapshotPath: fund.snapshotPath,
            snapshotSha256: fund.snapshotSha256,
            live: fund.live,
            gaps: fund.gaps,
            window: cardWindow(fund.window),
            latestNav: fund.headline.latestNav,
            latestDate: fund.headline.latestDate,
            latestScaleYi: fund.headline.latestScaleYi,
            manager: fund.headline.manager.name,
          })),
          commonHoldings: current.commonHoldings.slice(0, 20),
        } as unknown as JsonValue
      },
    },
    presentCall: args => ({ card: 'generic' as const, title: `fund_compare ${args.codes.join(',')}`, kind: 'fetch' as const }),
    async execute(args, exec) {
      const rawCodes = Array.isArray(args.codes) ? args.codes : []
      const seen = new Set<string>()
      const codes: string[] = []
      for (const raw of rawCodes) {
        if (typeof raw !== 'string') throw new Error('fund_compare codes must be strings')
        assertFundCode(raw)
        if (!seen.has(raw)) {
          seen.add(raw)
          codes.push(raw)
        }
      }
      if (codes.length < 2 || codes.length > 8) {
        throw new Error(`fund_compare needs 2-8 distinct six-digit fund codes, got ${codes.length}`)
      }
      const windowKey = (args.window ?? '1y') as ComparisonWindowKey
      const window = COMPARISON_WINDOWS[windowKey]
      if (window === undefined) throw new Error('fund_compare window must be one of 1y, 3y, all')
      const asOfDate = parseAsOfDate(args.asOfDate)
      const offline = args.offline ?? deps.config.offline
      const pipeline = async (agent: Agent | undefined, signal: AbortSignal, onProgress: (line: string) => void = () => undefined): Promise<FundCompareValue> => {
        onProgress('resolving workspace')
        const workspace = await resolveWorkspaceOf(deps.ctx, agent, signal)
        const reportRootAbs = reportRootOf(deps.config, workspace)

        const successful: Array<{ code: string, snapshot: FundSnapshot, live: boolean }> = []
        const failed: Array<{ code: string, error: string }> = []
        for (const [index, code] of codes.entries()) {
          onProgress(`acquiring ${code} (${index + 1}/${codes.length})`)
          try {
            const acquired = await acquireSnapshot(deps.store, code, {
              offline,
              reportRootAbs,
              signal,
              ...(asOfDate === undefined ? {} : { asOfDate }),
            })
            successful.push({ code, snapshot: acquired.snapshot, live: acquired.live })
          } catch (error) {
            failed.push({ code, error: error instanceof Error ? error.message : String(error) })
          }
        }
        if (successful.length < 2) {
          throw new Error(`fund_compare needs at least two successful funds; failed: ${failed.map(failure => `${failure.code}: ${failure.error}`).join('; ') || 'none'}`)
        }
        onProgress('sealing comparison')

      const now = Date.now()
      let version = versionStamp(now)
      let cursor = now
      while (existsSync(path.join(reportRootAbs, 'compare', version))) {
        cursor += 1000
        version = versionStamp(cursor)
      }
      const versionDir = path.join(reportRootAbs, 'compare', version)
      const snapshotsDir = path.join(versionDir, 'snapshots')
      await mkdir(snapshotsDir, { recursive: true })

      const comparison = compareSnapshots(successful.map(entry => entry.snapshot), deps.config.riskFreeRate, window)
      const artifactFunds: ArtifactFund[] = []
      const valueFunds: FundCompareValueFund[] = []
      for (const entry of successful) {
        const row = comparison.rows.find(candidate => candidate.code === entry.code)
        if (row === undefined) continue
        const snapshotFile = `snapshots/${entry.code}.json`
        const snapshotJson = JSON.stringify(entry.snapshot, null, 2)
        await writeFile(path.join(versionDir, snapshotFile), snapshotJson, 'utf8')
        const snapshotSha256 = sha256Of(snapshotJson)
        artifactFunds.push({
          code: entry.code,
          name: entry.snapshot.name,
          snapshotFile,
          snapshotSha256,
          live: entry.live,
          gaps: row.gaps,
          headline: row.headline,
          window: row.window,
        })
        valueFunds.push({
          code: entry.code,
          name: entry.snapshot.name,
          snapshotPath: path.relative(workspace, path.join(versionDir, snapshotFile)).split(path.sep).join('/'),
          snapshotSha256,
          live: entry.live,
          gaps: row.gaps,
          headline: row.headline,
          window: row.window,
        })
      }

      const artifact: ComparisonArtifact = {
        schema: 'dsh-fund-research/compare@v1',
        version,
        generatedAt: now,
        asOf: asOfDate ?? null,
        riskFreeRate: deps.config.riskFreeRate,
        commonEndDate: comparison.commonEndDate,
        window: { key: windowKey, label: window.label },
        funds: artifactFunds,
        commonHoldings: comparison.commonHoldings,
        alignmentGaps: comparison.gaps,
        failed,
      }
      const dataPathAbs = path.join(versionDir, 'comparison.json')
      const reportPathAbs = path.join(versionDir, 'report.md')
      const manifestPathAbs = path.join(versionDir, 'manifest.json')
      const dataJson = JSON.stringify(artifact, null, 2)
      await writeFile(dataPathAbs, dataJson, 'utf8')
      const dataSha256 = sha256Of(dataJson)
      const report = renderCompareReport(artifact, 'report.md', 'comparison.json', 'manifest.json')
      await writeFile(reportPathAbs, report, 'utf8')
      const reportSha256 = sha256Of(report)
      const manifest = {
        schema: 'dsh-fund-research/compare-manifest@v1',
        version,
        generatedAt: now,
        generator: deps.generator,
        reportSha256,
        dataSha256,
        funds: artifactFunds.map(fund => ({ code: fund.code, snapshotFile: fund.snapshotFile, snapshotSha256: fund.snapshotSha256 })),
      }
      const manifestJson = JSON.stringify(manifest, null, 2)
      await writeFile(manifestPathAbs, manifestJson, 'utf8')
      const manifestSha256 = sha256Of(manifestJson)
      const rel = (absolute: string): string => path.relative(workspace, absolute).split(path.sep).join('/')
      const gaps = [...new Set([...comparison.rows.flatMap(row => row.gaps), ...comparison.gaps])]
      return {
        kind: 'comparison' as const,
        version,
        reportPath: rel(reportPathAbs),
        dataPath: rel(dataPathAbs),
        manifestPath: rel(manifestPathAbs),
        reportSha256,
        dataSha256,
        manifestSha256,
        commonEndDate: comparison.commonEndDate,
        windowKey,
        windowLabel: window.label,
        asOfDate: asOfDate ?? null,
        funds: valueFunds,
        commonHoldings: comparison.commonHoldings,
        gaps,
        failed,
      }
      }
      if (args.background === true) {
        return startBackgroundJob(deps.ctx, {
          kind: FUND_COMPARE_JOB_KIND,
          label: `fund_compare ${codes.join(',')}`,
          owner: exec.agent?.id,
          run: (signal, onProgress) => pipeline(exec.agent, signal, onProgress),
          render: renderCompareValue,
          detail: value => `comparison ${value.version}`,
        })
      }
      return await pipeline(exec.agent, exec.signal)
    },
  })
}

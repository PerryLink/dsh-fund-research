/**
 * The `fund_portfolio` tool: analyze a user-weighted portfolio of one to eight
 * funds over one common aligned window, including a constant-weight portfolio
 * NAV series and weighted top-10 holding exposure. All inputs must resolve; the
 * tool does not silently renormalize missing funds. Research only — no
 * allocation recommendation.
 * @module dsh-fund-research/tools/portfolio
 */

import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { JsonValue } from '@deepseek-ai/dsh-util-values'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { FundHeadline } from '../headline.ts'
import {
  COMPARISON_WINDOWS,
  type ComparisonWindow,
  type ComparisonWindowKey,
} from '../comparison.ts'
import {
  analyzePortfolio,
  type PortfolioExposure,
  type PortfolioFundInput,
} from '../portfolio.ts'
import { acquireSnapshot, parseAsOfDate } from '../sources/snapshot.ts'
import { sha256Of } from '../sources/eastmoney.ts'
import { versionStamp } from '../report.ts'
import { FUND_PORTFOLIO_SCHEMA } from './portfolio-schema.ts'
import { BACKGROUND_VALUE_SCHEMA, startBackgroundJob, type BackgroundValue } from './background.ts'
import { assertFundCode, reportRootOf, resolveWorkspaceOf, type ToolDeps } from './shared.ts'

/** The background-job kind this producer registers (declaration-merged into JobKindMap). */
export const FUND_PORTFOLIO_JOB_KIND = 'fund-portfolio' as const

declare module '@deepseek-ai/dsh-jobs' {
  interface JobKindMap {
    'fund-portfolio': typeof FUND_PORTFOLIO_JOB_KIND
  }
}

/** One portfolio fund in the canonical value. */
export interface FundPortfolioValueFund {
  code: string
  name: string
  weight: number
  snapshotPath: string
  snapshotSha256: string
  live: boolean
  gaps: string[]
  headline: FundHeadline
  window: ComparisonWindow | null
}

/** Canonical value of one `fund_portfolio` call. */
export interface FundPortfolioValue {
  kind: 'portfolio'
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
  funds: FundPortfolioValueFund[]
  portfolioWindow: ComparisonWindow | null
  exposures: PortfolioExposure[]
  gaps: string[]
}

/** One internal portfolio artifact fund. */
interface ArtifactFund {
  code: string
  name: string
  weight: number
  snapshotFile: string
  snapshotSha256: string
  live: boolean
  gaps: string[]
  headline: FundHeadline
  window: ComparisonWindow | null
}

/** The sealed `portfolio.json` artifact. */
interface PortfolioArtifact {
  schema: 'dsh-fund-research/portfolio@v1'
  version: string
  generatedAt: number
  asOf: string | null
  riskFreeRate: number
  commonEndDate: string
  window: { key: ComparisonWindowKey, label: string }
  funds: ArtifactFund[]
  portfolioWindow: ComparisonWindow | null
  exposures: PortfolioExposure[]
  alignmentGaps: string[]
}

/** Percent formatter. */
function pct(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : `${value}%`
}

/** Render the human portfolio report. */
function renderPortfolioReport(artifact: PortfolioArtifact): string {
  const lines: string[] = [
    '# 多基金组合透视',
    '',
    '> 仅供研究参考，不构成投资建议。组合权重由用户提供，工具不做配置推荐；历史业绩不预示未来表现。',
    '',
    `- 对齐截止日：**${artifact.commonEndDate}**`,
    `- 对比窗口：**${artifact.window.label}**`,
    `- 无风险利率：${artifact.riskFreeRate}（配置项）`,
    `- asOf 截点：${artifact.asOf ?? '无'}`,
    '',
    '## 组合权重与最新概况',
    '',
    '| 基金 | 代码 | 权重 | 最新净值 | 净值日期 | 规模（亿） | 经理 |',
    '|---|---|---|---|---|---|---|',
  ]
  for (const fund of artifact.funds) {
    lines.push(`| ${fund.headline.name} | ${fund.code} | ${fund.weight} | ${fund.headline.latestNav} | ${fund.headline.latestDate} | ${fund.headline.latestScaleYi ?? '—'} | ${fund.headline.manager.name || '—'} |`)
  }
  lines.push(
    '',
    '## 对齐窗口业绩',
    '',
    '| 组合/基金 | 区间 | 交易日 | 区间收益 | 年化收益 | 年化波动 | 最大回撤 | Sharpe |',
    '|---|---|---|---|---|---|---|---|',
  )
  const portfolio = artifact.portfolioWindow
  lines.push(`| **组合（常数权重）** | ${portfolio === null ? '数据不足' : `${portfolio.start} ~ ${portfolio.end}`} | ${portfolio?.days ?? '—'} | ${pct(portfolio?.periodReturnPct)} | ${pct(portfolio?.annualizedReturnPct)} | ${pct(portfolio?.volatilityPct)} | ${pct(portfolio?.maxDrawdownPct)} | ${portfolio?.sharpe ?? '—'} |`)
  for (const fund of artifact.funds) {
    const w = fund.window
    lines.push(`| ${fund.headline.name} | ${w === null ? '数据不足' : `${w.start} ~ ${w.end}`} | ${w?.days ?? '—'} | ${pct(w?.periodReturnPct)} | ${pct(w?.annualizedReturnPct)} | ${pct(w?.volatilityPct)} | ${pct(w?.maxDrawdownPct)} | ${w?.sharpe ?? '—'} |`)
  }
  lines.push(
    '',
    '## 加权前十大重仓暴露',
    '',
  )
  if (artifact.exposures.length === 0) {
    lines.push('**数据缺口**：没有可用的前十大重仓数据，无法计算加权暴露。')
  } else {
    lines.push('| 股票 | 代码 | 加权暴露（百分点） | 明细（基金权重 × 该股占基金净值比） |', '|---|---|---|---|')
    for (const exposure of artifact.exposures) {
      lines.push(`| ${exposure.name} | ${exposure.code} | ${exposure.weightedNavPct} | ${exposure.funds.map(fund => `${fund.code}:${fund.weight}×${fund.navPct}%`).join('、')} |`)
    }
    lines.push('', '注：加权暴露 = Σ(基金权重 × 该基金前十大重仓中该股的 NAV 权重)，不是完整持仓穿透；未进入前十大重仓的持仓和现金不在其中。')
  }
  lines.push('', '## 数据缺口', '')
  const gaps: string[] = []
  for (const fund of artifact.funds) {
    if (fund.gaps.length > 0) gaps.push(`- ${fund.code} ${fund.headline.name}：${fund.gaps.join('、')}`)
  }
  for (const gap of artifact.alignmentGaps) gaps.push(`- ${gap}`)
  lines.push(gaps.length === 0 ? '未声明数据缺口。' : gaps.join('\n'))
  lines.push(
    '',
    '## 数据源与可重算路径',
    '',
    '- 本报告：report.md',
    '- 机器数据：portfolio.json（组合权重、窗口指标、暴露与各基金 headline）',
    '- 组合清单：manifest.json（报告、数据与全部快照哈希）',
    '',
  )
  for (const fund of artifact.funds) {
    lines.push(`- ${fund.code} ${fund.headline.name}：snapshots/${fund.code}.json，sha256 ${fund.snapshotSha256}`)
  }
  lines.push(
    '',
    '## 统计口径与限制',
    '',
    '- 组合 NAV 为**常数权重**序列：在共同交易日的每个区间按基金区间收益加权，隐含区间末再平衡；未计申购赎回费、税费和滑点。',
    '- 共同日期取各基金在该窗口内都有的净值日期；缺失日期会使组合窗口缩短，并在缺口里声明。',
    '- 单基金区间收益、年化收益、波动率、最大回撤和 Sharpe 的口径与 dsh-fund-research 主报告一致。',
    '- 加权暴露只基于公开前十大重仓；持仓披露有季度滞后；不构成投资建议。',
    '',
    '> 仅供研究参考，不构成投资建议。',
  )
  return `${lines.join('\n')}\n`
}

/** Render the model-facing portfolio summary. */
function renderPortfolioValue(value: FundPortfolioValue): string {
  const lines = [
    `基金组合透视 ${value.funds.map(fund => `${fund.code}@${fund.weight}`).join(' / ')} — 仅供研究参考，不构成投资建议`,
    `对齐截止 ${value.commonEndDate}，窗口 ${value.windowLabel}；报告 ${value.reportPath}`,
  ]
  for (const fund of value.funds) {
    const w = fund.window
    lines.push(`- ${fund.code} ${fund.name}（权重 ${fund.weight}）：${w === null ? '窗口数据不足' : `${w.periodReturnPct}%`}`)
  }
  if (value.portfolioWindow !== null) {
    lines.push(`组合（常数权重）：${value.portfolioWindow.periodReturnPct}% / 最大回撤 ${value.portfolioWindow.maxDrawdownPct}% / Sharpe ${value.portfolioWindow.sharpe}`)
  } else {
    lines.push('组合窗口数据不足。')
  }
  if (value.exposures.length > 0) {
    lines.push(`加权前十大重仓：${value.exposures.slice(0, 5).map(exposure => `${exposure.name}(${exposure.weightedNavPct}%)`).join('、')}`)
  }
  if (value.gaps.length > 0) lines.push(`数据缺口：${value.gaps.join('、')}`)
  return lines.join('\n')
}

/** Render either a completed portfolio analysis or the background-job handle. */
function renderPortfolioOutput(value: FundPortfolioValue | BackgroundValue): string {
  if (value.kind === 'background') return `fund_portfolio 后台任务已启动（jobId ${value.jobId}）；完成后读取 job 输出。`
  return renderPortfolioValue(value)
}

/** Compact window for the browser card. */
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
 * Build the `fund_portfolio` tool definition.
 * @param deps - shared tool dependencies.
 * @returns the registry-ready tool definition.
 */
export function buildPortfolioTool(deps: ToolDeps) {
  return defineTool({
    name: 'fund_portfolio',
    description: 'Analyze a user-weighted portfolio of one to eight Chinese public funds over one common aligned window (1y/3y/all): aligned per-fund metrics, a constant-weight portfolio NAV series and weighted top-10 holding exposure. All requested funds must resolve; missing funds fail loudly instead of renormalizing. Set background: true to run as a background job. Research only — not investment advice.',
    parameters: {
      holdings: {
        type: 'array',
        required: true,
        description: 'Portfolio holdings: [{ code: six-digit fund code, weight: positive fraction }]; weights must sum to 1.',
        items: {
          type: 'object',
          properties: {
            code: { type: 'string', required: true, description: 'Six-digit fund code.' },
            weight: { type: 'number', required: true, description: 'Portfolio weight as a fraction (e.g. 0.5).' },
          },
          additionalProperties: false,
        },
      },
      window: { type: 'string', enum: ['1y', '3y', 'all'], description: 'Aligned lookback window (1y, 3y, or all available history). Default 1y.' },
      offline: { type: 'boolean', description: 'Read snapshots from the storage domain/disk only (no network). Defaults to the plugin config.' },
      asOfDate: { type: 'string', description: 'ISO 8601 date (YYYY-MM-DD) cutoff: only NAV points on or before it are used. Empty = no cutoff. Future dates fail loudly.' },
      background: { type: 'boolean', description: 'Run as a background job (returns a job id handle). Default false.' },
    },
    output: {
      schema: { oneOf: [FUND_PORTFOLIO_SCHEMA, BACKGROUND_VALUE_SCHEMA] },
      render: (_args, value) => [{ type: 'text', text: renderPortfolioOutput(value as FundPortfolioValue | BackgroundValue) }],
      presentationMeta: (_args, value) => {
        if ((value as FundPortfolioValue | BackgroundValue).kind === 'background') {
          const running = value as BackgroundValue
          return { kind: 'background', jobId: running.jobId } as unknown as JsonValue
        }
        const current = value as FundPortfolioValue
        return {
          kind: 'portfolio',
          version: current.version,
          reportPath: current.reportPath,
          manifestPath: current.manifestPath,
          commonEndDate: current.commonEndDate,
          windowLabel: current.windowLabel,
          asOfDate: current.asOfDate,
          gaps: current.gaps,
          portfolioWindow: cardWindow(current.portfolioWindow),
          funds: current.funds.map(fund => ({
            code: fund.code,
            name: fund.name,
            weight: fund.weight,
            snapshotPath: fund.snapshotPath,
            live: fund.live,
            gaps: fund.gaps,
            window: cardWindow(fund.window),
            latestNav: fund.headline.latestNav,
            latestDate: fund.headline.latestDate,
            manager: fund.headline.manager.name,
          })),
          exposures: current.exposures.slice(0, 12),
        } as unknown as JsonValue
      },
    },
    presentCall: args => ({ card: 'generic' as const, title: `fund_portfolio ${args.holdings.map(item => `${item.code}@${item.weight}`).join(',')}`, kind: 'fetch' as const }),
    async execute(args, exec) {
      const rawHoldings = Array.isArray(args.holdings) ? args.holdings : []
      if (rawHoldings.length < 1 || rawHoldings.length > 8) throw new Error('fund_portfolio needs 1-8 holdings')
      const seen = new Set<string>()
      const parsed: Array<{ code: string, weight: number }> = []
      let total = 0
      for (const item of rawHoldings) {
        const code = typeof item.code === 'string' ? item.code : ''
        assertFundCode(code)
        if (seen.has(code)) throw new Error(`fund_portfolio duplicate code ${code}`)
        seen.add(code)
        if (!Number.isFinite(item.weight) || item.weight <= 0) throw new Error(`fund_portfolio weight for ${code} must be positive`)
        parsed.push({ code, weight: item.weight })
        total += item.weight
      }
      if (Math.abs(total - 1) > 1e-6) throw new Error(`fund_portfolio weights must sum to 1, got ${total}`)
      const windowKey = (args.window ?? '1y') as ComparisonWindowKey
      const window = COMPARISON_WINDOWS[windowKey]
      if (window === undefined) throw new Error('fund_portfolio window must be one of 1y, 3y, all')
      const asOfDate = parseAsOfDate(args.asOfDate)
      const offline = args.offline ?? deps.config.offline
      const pipeline = async (agent: Agent | undefined, signal: AbortSignal, onProgress: (line: string) => void = () => undefined): Promise<FundPortfolioValue> => {
        onProgress('resolving workspace')
        const workspace = await resolveWorkspaceOf(deps.ctx, agent, signal)
        const reportRootAbs = reportRootOf(deps.config, workspace)

        const inputs: PortfolioFundInput[] = []
        const liveByCode = new Map<string, boolean>()
        const failures: Array<{ code: string, error: string }> = []
        for (const [index, item] of parsed.entries()) {
          onProgress(`acquiring ${item.code} (${index + 1}/${parsed.length})`)
          try {
            const acquired = await acquireSnapshot(deps.store, item.code, {
              offline,
              reportRootAbs,
              signal,
              ...(asOfDate === undefined ? {} : { asOfDate }),
            })
            inputs.push({ code: item.code, weight: item.weight, snapshot: acquired.snapshot })
            liveByCode.set(item.code, acquired.live)
          } catch (error) {
            failures.push({ code: item.code, error: error instanceof Error ? error.message : String(error) })
          }
        }
        if (failures.length > 0) {
          throw new Error(`fund_portfolio requires every holding; failed: ${failures.map(failure => `${failure.code}: ${failure.error}`).join('; ')}`)
        }
        onProgress('sealing portfolio')

      const now = Date.now()
      let version = versionStamp(now)
      let cursor = now
      while (existsSync(path.join(reportRootAbs, 'portfolio', version))) {
        cursor += 1000
        version = versionStamp(cursor)
      }
      const versionDir = path.join(reportRootAbs, 'portfolio', version)
      const snapshotsDir = path.join(versionDir, 'snapshots')
      await mkdir(snapshotsDir, { recursive: true })
      const result = analyzePortfolio(inputs, deps.config.riskFreeRate, window)
      const artifactFunds: ArtifactFund[] = []
      const valueFunds: FundPortfolioValueFund[] = []
      for (const input of inputs) {
        const row = result.rows.find(candidate => candidate.code === input.code)
        if (row === undefined) continue
        const snapshotFile = `snapshots/${input.code}.json`
        const snapshotJson = JSON.stringify(input.snapshot, null, 2)
        await writeFile(path.join(versionDir, snapshotFile), snapshotJson, 'utf8')
        const snapshotSha256 = sha256Of(snapshotJson)
        artifactFunds.push({
          code: input.code,
          name: input.snapshot.name,
          weight: input.weight,
          snapshotFile,
          snapshotSha256,
          live: liveByCode.get(input.code) ?? false,
          gaps: row.gaps,
          headline: row.headline,
          window: row.window,
        })
        valueFunds.push({
          code: input.code,
          name: input.snapshot.name,
          weight: input.weight,
          snapshotPath: path.relative(workspace, path.join(versionDir, snapshotFile)).split(path.sep).join('/'),
          snapshotSha256,
          live: liveByCode.get(input.code) ?? false,
          gaps: row.gaps,
          headline: row.headline,
          window: row.window,
        })
      }
      const artifact: PortfolioArtifact = {
        schema: 'dsh-fund-research/portfolio@v1',
        version,
        generatedAt: now,
        asOf: asOfDate ?? null,
        riskFreeRate: deps.config.riskFreeRate,
        commonEndDate: result.commonEndDate,
        window: { key: windowKey, label: window.label },
        funds: artifactFunds,
        portfolioWindow: result.portfolioWindow,
        exposures: result.exposures,
        alignmentGaps: result.gaps,
      }
      const dataPathAbs = path.join(versionDir, 'portfolio.json')
      const reportPathAbs = path.join(versionDir, 'report.md')
      const manifestPathAbs = path.join(versionDir, 'manifest.json')
      const dataJson = JSON.stringify(artifact, null, 2)
      await writeFile(dataPathAbs, dataJson, 'utf8')
      const dataSha256 = sha256Of(dataJson)
      const report = renderPortfolioReport(artifact)
      await writeFile(reportPathAbs, report, 'utf8')
      const reportSha256 = sha256Of(report)
      const manifest = {
        schema: 'dsh-fund-research/portfolio-manifest@v1',
        version,
        generatedAt: now,
        generator: deps.generator,
        reportSha256,
        dataSha256,
        funds: artifactFunds.map(fund => ({ code: fund.code, weight: fund.weight, snapshotFile: fund.snapshotFile, snapshotSha256: fund.snapshotSha256 })),
      }
      const manifestJson = JSON.stringify(manifest, null, 2)
      await writeFile(manifestPathAbs, manifestJson, 'utf8')
      const manifestSha256 = sha256Of(manifestJson)
      const rel = (absolute: string): string => path.relative(workspace, absolute).split(path.sep).join('/')
      const gaps = [...new Set([...result.rows.flatMap(row => row.gaps), ...result.gaps])]
      return {
        kind: 'portfolio' as const,
        version,
        reportPath: rel(reportPathAbs),
        dataPath: rel(dataPathAbs),
        manifestPath: rel(manifestPathAbs),
        reportSha256,
        dataSha256,
        manifestSha256,
        commonEndDate: result.commonEndDate,
        windowKey,
        windowLabel: window.label,
        asOfDate: asOfDate ?? null,
        funds: valueFunds,
        portfolioWindow: result.portfolioWindow,
        exposures: result.exposures,
        gaps,
      }
      }
      if (args.background === true) {
        return startBackgroundJob(deps.ctx, {
          kind: FUND_PORTFOLIO_JOB_KIND,
          label: `fund_portfolio ${parsed.map(item => `${item.code}@${item.weight}`).join(',')}`,
          owner: exec.agent?.id,
          run: (signal, onProgress) => pipeline(exec.agent, signal, onProgress),
          render: renderPortfolioValue,
          detail: value => `portfolio ${value.version}`,
        })
      }
      return await pipeline(exec.agent, exec.signal)
    },
  })
}

/**
 * Session projection for the fund-research tool results. The fold is pure and
 * synchronous: it follows tool/call and tool/result events, keeps at most 30
 * bounded artifacts, and exposes only a client-safe summary to the Web report
 * index. Durability comes from the session log plus the projection cache.
 * @module dsh-fund-research/projection
 */

import { z as zod } from 'zod'
import type { ProjectionDefinition } from '@deepseek-ai/dsh-session-projection'
import type { SessionEvent } from '@deepseek-ai/dsh-session'

/** The projection key. */
export const FUND_RESEARCH_PROJECTION_KEY = 'fundResearch' as const

/** Artifact kinds kept by the session report index. */
export type FundResearchArtifactKind = 'report' | 'summary' | 'comparison' | 'portfolio' | 'snapshot' | 'search' | 'background'

/** One bounded session artifact shown by the report index. */
export interface FundResearchArtifact {
  kind: FundResearchArtifactKind
  at: number
  title: string
  code?: string | undefined
  name?: string | undefined
  version?: string | undefined
  reportPath?: string | undefined
  manifestPath?: string | undefined
  asOfDate?: string | null | undefined
  gaps: string[]
  windowLabel?: string | undefined
  count?: number | undefined
  failed?: number | undefined
  jobId?: string | undefined
}

/** Client-visible view of the projection. */
export interface FundResearchProjectionView {
  artifacts: FundResearchArtifact[]
  counts: {
    reports: number
    summaries: number
    comparisons: number
    portfolios: number
    snapshots: number
    searches: number
    backgrounds: number
  }
}

/** Internal projection state including outstanding tool call ids. */
export interface FundResearchProjectionState extends FundResearchProjectionView {
  pending: Record<string, true>
}

declare module '@deepseek-ai/dsh-session-projection/types' {
  interface SessionProjectionMap {
    /** Bounded fund-research artifacts from the Session log. */
    fundResearch: FundResearchProjectionView
  }
}

const TOOL_NAMES = new Set(['fund_research', 'fund_snapshot', 'fund_search', 'fund_compare', 'fund_portfolio'])
const MAX_ARTIFACTS = 30

const countsSchema = zod.object({
  reports: zod.number(),
  summaries: zod.number(),
  comparisons: zod.number(),
  portfolios: zod.number(),
  snapshots: zod.number(),
  searches: zod.number(),
  backgrounds: zod.number(),
}).strict()

const artifactSchema = zod.object({
  kind: zod.enum(['report', 'summary', 'comparison', 'portfolio', 'snapshot', 'search', 'background']),
  at: zod.number(),
  title: zod.string(),
  code: zod.string().optional(),
  name: zod.string().optional(),
  version: zod.string().optional(),
  reportPath: zod.string().optional(),
  manifestPath: zod.string().optional(),
  asOfDate: zod.string().nullable().optional(),
  gaps: zod.array(zod.string()),
  windowLabel: zod.string().optional(),
  count: zod.number().optional(),
  failed: zod.number().optional(),
  jobId: zod.string().optional(),
}).strict()

const viewSchema = zod.object({
  artifacts: zod.array(artifactSchema),
  counts: countsSchema,
}).strict()

const stateSchema = zod.object({
  artifacts: zod.array(artifactSchema),
  counts: countsSchema,
  pending: zod.record(zod.string(), zod.literal(true)),
}).strict()

/** Empty counts. */
function emptyCounts(): FundResearchProjectionView['counts'] {
  return { reports: 0, summaries: 0, comparisons: 0, portfolios: 0, snapshots: 0, searches: 0, backgrounds: 0 }
}

/** Empty projection state. */
function emptyState(): FundResearchProjectionState {
  return { artifacts: [], counts: emptyCounts(), pending: {} }
}

/** Read a string field from an unknown record. */
function field(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key]
  return typeof value === 'string' ? value : undefined
}

/** Read an array of strings from an unknown record. */
function strings(record: Record<string, unknown>, key: string): string[] {
  const value = record[key]
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []
}

/** Read an array of records from an unknown record. */
function records(record: Record<string, unknown>, key: string): Array<Record<string, unknown>> {
  const value = record[key]
  return Array.isArray(value) ? value.filter((entry): entry is Record<string, unknown> => entry !== null && typeof entry === 'object') : []
}

/** Read a numeric field from an unknown record. */
function numeric(record: Record<string, unknown>, key: string): number | undefined {
  const value = record[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

/** Build a report artifact from common report fields. */
function reportArtifact(record: Record<string, unknown>, at: number, fallbackTitle: string): FundResearchArtifact {
  const code = field(record, 'code')
  const name = field(record, 'name')
  const title = code === undefined && name === undefined ? fallbackTitle : `报告 ${code ?? ''} ${name ?? ''}`.trim()
  return {
    kind: 'report',
    at,
    title,
    ...(code === undefined ? {} : { code }),
    ...(name === undefined ? {} : { name }),
    ...(field(record, 'version') === undefined ? {} : { version: field(record, 'version') }),
    ...(field(record, 'reportPath') === undefined ? {} : { reportPath: field(record, 'reportPath') }),
    ...(field(record, 'manifestPath') === undefined ? {} : { manifestPath: field(record, 'manifestPath') }),
    ...(typeof record.asOfDate === 'string' ? { asOfDate: record.asOfDate } : record.asOfDate === null ? { asOfDate: null } : {}),
    gaps: strings(record, 'gaps'),
  }
}

/**
 * Convert one tool-result presentation meta into bounded session artifacts.
 * @param meta - the presentation meta from the tool result.
 * @param at - committed event time.
 * @returns zero or more artifacts; unknown kinds are ignored.
 */
export function artifactsOf(meta: unknown, at: number): FundResearchArtifact[] {
  if (meta === null || typeof meta !== 'object') return []
  const record = meta as Record<string, unknown>
  const kind = field(record, 'kind')
  if (kind === 'sealed') return [reportArtifact(record, at, '基金研究报告')]
  if (kind === 'summary') {
    const funds = records(record, 'funds')
    const artifacts: FundResearchArtifact[] = [{
      kind: 'summary',
      at,
      title: `基金研究汇总（${funds.length} 只）`,
      count: funds.length,
      failed: numeric(record, 'failed') ?? 0,
      gaps: [],
    }]
    for (const fund of funds) {
      if (field(fund, 'error') !== undefined && field(fund, 'error') !== null) continue
      if (field(fund, 'reportPath') === undefined) continue
      artifacts.push(reportArtifact(fund, at, '基金研究报告'))
    }
    return artifacts
  }
  if (kind === 'comparison') {
    const funds = records(record, 'funds')
    const codes = funds.map(fund => field(fund, 'code')).filter((code): code is string => code !== undefined)
    return [{
      kind: 'comparison',
      at,
      title: `基金对比 ${codes.join(' / ')}`.trim(),
      ...(field(record, 'version') === undefined ? {} : { version: field(record, 'version') }),
      ...(field(record, 'reportPath') === undefined ? {} : { reportPath: field(record, 'reportPath') }),
      ...(field(record, 'manifestPath') === undefined ? {} : { manifestPath: field(record, 'manifestPath') }),
      ...(typeof record.asOfDate === 'string' ? { asOfDate: record.asOfDate } : record.asOfDate === null ? { asOfDate: null } : {}),
      gaps: strings(record, 'gaps'),
      ...(field(record, 'windowLabel') === undefined ? {} : { windowLabel: field(record, 'windowLabel') }),
      ...(Array.isArray(record.failed) ? { failed: record.failed.length } : {}),
    }]
  }
  if (kind === 'portfolio') {
    const funds = records(record, 'funds')
    const codes = funds.map(fund => `${field(fund, 'code') ?? '?'}@${numeric(fund, 'weight') ?? '?'}`)
    return [{
      kind: 'portfolio',
      at,
      title: `基金组合 ${codes.join(' / ')}`.trim(),
      ...(field(record, 'version') === undefined ? {} : { version: field(record, 'version') }),
      ...(field(record, 'reportPath') === undefined ? {} : { reportPath: field(record, 'reportPath') }),
      ...(field(record, 'manifestPath') === undefined ? {} : { manifestPath: field(record, 'manifestPath') }),
      ...(typeof record.asOfDate === 'string' ? { asOfDate: record.asOfDate } : record.asOfDate === null ? { asOfDate: null } : {}),
      gaps: strings(record, 'gaps'),
      ...(field(record, 'windowLabel') === undefined ? {} : { windowLabel: field(record, 'windowLabel') }),
    }]
  }
  if (kind === 'snapshot') {
    const code = field(record, 'code')
    const name = field(record, 'name')
    return [{
      kind: 'snapshot',
      at,
      title: `快照 ${code ?? ''} ${name ?? ''}`.trim(),
      ...(code === undefined ? {} : { code }),
      ...(name === undefined ? {} : { name }),
      ...(field(record, 'version') === undefined ? {} : { version: field(record, 'version') }),
      ...(field(record, 'cardPath') === undefined ? {} : { reportPath: field(record, 'cardPath') }),
      ...(typeof record.asOfDate === 'string' ? { asOfDate: record.asOfDate } : record.asOfDate === null ? { asOfDate: null } : {}),
      gaps: strings(record, 'gaps'),
    }]
  }
  if (kind === 'search') {
    const query = field(record, 'query') ?? ''
    return [{ kind: 'search', at, title: `搜索 ${query}`, count: numeric(record, 'count') ?? 0, gaps: [] }]
  }
  if (kind === 'background') {
    const jobId = field(record, 'jobId')
    return [{ kind: 'background', at, title: `后台任务 ${jobId ?? ''}`.trim(), gaps: [], ...(jobId === undefined ? {} : { jobId }) }]
  }
  return []
}

/** The projection definition. */
export const fundResearchProjectionDefinition = {
  key: FUND_RESEARCH_PROJECTION_KEY,
  stateVersion: 1,
  stateSchema,
  init: () => emptyState(),
  apply: (state: FundResearchProjectionState, event: SessionEvent): FundResearchProjectionState => {
    if (event.type === 'tool/call') {
      if (!TOOL_NAMES.has(event.data.name)) return state
      if (state.pending[event.data.callId] === true) return state
      return { ...state, pending: { ...state.pending, [event.data.callId]: true } }
    }
    if (event.type !== 'tool/result') return state
    const callId = event.data.message.source.callId
    if (state.pending[callId] !== true) return state
    const pending = { ...state.pending }
    delete pending[callId]
    const artifacts = artifactsOf(event.data.meta, event.time)
    if (artifacts.length === 0) {
      return { ...state, pending }
    }
    const counts = { ...state.counts }
    for (const artifact of artifacts) {
      if (artifact.kind === 'report') counts.reports += 1
      else if (artifact.kind === 'summary') counts.summaries += 1
      else if (artifact.kind === 'comparison') counts.comparisons += 1
      else if (artifact.kind === 'portfolio') counts.portfolios += 1
      else if (artifact.kind === 'snapshot') counts.snapshots += 1
      else if (artifact.kind === 'search') counts.searches += 1
      else counts.backgrounds += 1
    }
    return {
      ...state,
      pending,
      artifacts: [...state.artifacts, ...artifacts].slice(-MAX_ARTIFACTS),
      counts,
    }
  },
  wire: {
    viewSchema,
    summary: false,
    view: (state: FundResearchProjectionState): FundResearchProjectionView => {
      const cached = viewCache.get(state)
      if (cached !== undefined) return cached
      const view: FundResearchProjectionView = { artifacts: state.artifacts, counts: state.counts }
      viewCache.set(state, view)
      return view
    },
  },
} satisfies ProjectionDefinition<'fundResearch', FundResearchProjectionState>

/** Per-state view cache so unchanged states preserve the view reference. */
const viewCache = new WeakMap<FundResearchProjectionState, FundResearchProjectionView>()

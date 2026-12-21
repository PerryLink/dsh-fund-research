/**
 * Session projection for the fund-research tool results. The fold is pure and
 * synchronous: it follows tool/call and tool/result events, keeps at most 30
 * bounded artifacts, and exposes only a client-safe summary to the Web report
 * index. Durability comes from the session log plus the projection cache.
 * @module dsh-fund-research/projection
 */
import { z as zod } from 'zod';
/** The projection key. */
export const FUND_RESEARCH_PROJECTION_KEY = 'fundResearch';
const TOOL_NAMES = new Set(['fund_research', 'fund_snapshot', 'fund_search', 'fund_compare', 'fund_portfolio']);
const MAX_ARTIFACTS = 30;
const countsSchema = zod.object({
    reports: zod.number(),
    summaries: zod.number(),
    comparisons: zod.number(),
    portfolios: zod.number(),
    snapshots: zod.number(),
    searches: zod.number(),
    backgrounds: zod.number(),
}).strict();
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
}).strict();
const viewSchema = zod.object({
    artifacts: zod.array(artifactSchema),
    counts: countsSchema,
}).strict();
const stateSchema = zod.object({
    artifacts: zod.array(artifactSchema),
    counts: countsSchema,
    pending: zod.record(zod.string(), zod.literal(true)),
}).strict();
/** Empty counts. */
function emptyCounts() {
    return { reports: 0, summaries: 0, comparisons: 0, portfolios: 0, snapshots: 0, searches: 0, backgrounds: 0 };
}
/** Empty projection state. */
function emptyState() {
    return { artifacts: [], counts: emptyCounts(), pending: {} };
}
/** Read a string field from an unknown record. */
function field(record, key) {
    const value = record[key];
    return typeof value === 'string' ? value : undefined;
}
/** Read an array of strings from an unknown record. */
function strings(record, key) {
    const value = record[key];
    return Array.isArray(value) ? value.filter((entry) => typeof entry === 'string') : [];
}
/** Read an array of records from an unknown record. */
function records(record, key) {
    const value = record[key];
    return Array.isArray(value) ? value.filter((entry) => entry !== null && typeof entry === 'object') : [];
}
/** Read a numeric field from an unknown record. */
function numeric(record, key) {
    const value = record[key];
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}
/** Build a report artifact from common report fields. */
function reportArtifact(record, at, fallbackTitle) {
    const code = field(record, 'code');
    const name = field(record, 'name');
    const title = code === undefined && name === undefined ? fallbackTitle : `报告 ${code ?? ''} ${name ?? ''}`.trim();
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
    };
}
/**
 * Convert one tool-result presentation meta into bounded session artifacts.
 * @param meta - the presentation meta from the tool result.
 * @param at - committed event time.
 * @returns zero or more artifacts; unknown kinds are ignored.
 */
export function artifactsOf(meta, at) {
    if (meta === null || typeof meta !== 'object')
        return [];
    const record = meta;
    const kind = field(record, 'kind');
    if (kind === 'sealed')
        return [reportArtifact(record, at, '基金研究报告')];
    if (kind === 'summary') {
        const funds = records(record, 'funds');
        const artifacts = [{
                kind: 'summary',
                at,
                title: `基金研究汇总（${funds.length} 只）`,
                count: funds.length,
                failed: numeric(record, 'failed') ?? 0,
                gaps: [],
            }];
        for (const fund of funds) {
            if (field(fund, 'error') !== undefined && field(fund, 'error') !== null)
                continue;
            if (field(fund, 'reportPath') === undefined)
                continue;
            artifacts.push(reportArtifact(fund, at, '基金研究报告'));
        }
        return artifacts;
    }
    if (kind === 'comparison') {
        const funds = records(record, 'funds');
        const codes = funds.map(fund => field(fund, 'code')).filter((code) => code !== undefined);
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
            }];
    }
    if (kind === 'portfolio') {
        const funds = records(record, 'funds');
        const codes = funds.map(fund => `${field(fund, 'code') ?? '?'}@${numeric(fund, 'weight') ?? '?'}`);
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
            }];
    }
    if (kind === 'snapshot') {
        const code = field(record, 'code');
        const name = field(record, 'name');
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
            }];
    }
    if (kind === 'search') {
        const query = field(record, 'query') ?? '';
        return [{ kind: 'search', at, title: `搜索 ${query}`, count: numeric(record, 'count') ?? 0, gaps: [] }];
    }
    if (kind === 'background') {
        const jobId = field(record, 'jobId');
        return [{ kind: 'background', at, title: `后台任务 ${jobId ?? ''}`.trim(), gaps: [], ...(jobId === undefined ? {} : { jobId }) }];
    }
    return [];
}
/** The projection definition. */
export const fundResearchProjectionDefinition = {
    key: FUND_RESEARCH_PROJECTION_KEY,
    stateVersion: 1,
    stateSchema,
    init: () => emptyState(),
    apply: (state, event) => {
        if (event.type === 'tool/call') {
            if (!TOOL_NAMES.has(event.data.name))
                return state;
            if (state.pending[event.data.callId] === true)
                return state;
            return { ...state, pending: { ...state.pending, [event.data.callId]: true } };
        }
        if (event.type !== 'tool/result')
            return state;
        const callId = event.data.message.source.callId;
        if (state.pending[callId] !== true)
            return state;
        const pending = { ...state.pending };
        delete pending[callId];
        const artifacts = artifactsOf(event.data.meta, event.time);
        if (artifacts.length === 0) {
            return { ...state, pending };
        }
        const counts = { ...state.counts };
        for (const artifact of artifacts) {
            if (artifact.kind === 'report')
                counts.reports += 1;
            else if (artifact.kind === 'summary')
                counts.summaries += 1;
            else if (artifact.kind === 'comparison')
                counts.comparisons += 1;
            else if (artifact.kind === 'portfolio')
                counts.portfolios += 1;
            else if (artifact.kind === 'snapshot')
                counts.snapshots += 1;
            else if (artifact.kind === 'search')
                counts.searches += 1;
            else
                counts.backgrounds += 1;
        }
        return {
            ...state,
            pending,
            artifacts: [...state.artifacts, ...artifacts].slice(-MAX_ARTIFACTS),
            counts,
        };
    },
    wire: {
        viewSchema,
        summary: false,
        view: (state) => {
            const cached = viewCache.get(state);
            if (cached !== undefined)
                return cached;
            const view = { artifacts: state.artifacts, counts: state.counts };
            viewCache.set(state, view);
            return view;
        },
    },
};
/** Per-state view cache so unchanged states preserve the view reference. */
const viewCache = new WeakMap();
//# sourceMappingURL=projection.js.map
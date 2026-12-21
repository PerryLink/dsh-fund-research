/**
 * The `fund_research` tool: the full deterministic research pipeline for one
 * Chinese public mutual fund — acquire (or read the snapshot layer offline),
 * compute, assemble, verify citations, seal the versioned report, and append
 * the audit events. Long runs can be delegated to a `fund-report` background
 * job over `ctx.jobs`. Research only — not investment advice.
 * @module dsh-fund-research/tools/research
 */
import { type SourceQualityEntry } from '../discovery.js';
import { type FundHeadline } from '../headline.js';
import { type FundRunSummaryEntry, type ToolDeps } from './shared.js';
/** The background-job kind this producer registers (declaration-merged into JobKindMap). */
export declare const FUND_REPORT_JOB_KIND: "fund-report";
declare module '@deepseek-ai/dsh-jobs' {
    interface JobKindMap {
        'fund-report': typeof FUND_REPORT_JOB_KIND;
    }
}
/** The foreground canonical value of one `fund_research` call. */
export interface ResearchValue {
    kind: 'sealed';
    code: string;
    name: string;
    version: string;
    reportPath: string;
    manifestPath: string;
    snapshotPath: string;
    reportSha256: string;
    manifestSha256: string;
    snapshotSha256: string;
    verifyEngine: string;
    verdicts: {
        verified: number;
        mismatch: number;
        notFound: number;
        unverifiable: number;
    };
    gaps: string[];
    /** Bounded structured metrics for programmatic callers and the browser card. */
    headline: FundHeadline;
    sections: string[];
    live: boolean;
    offline: boolean;
    /** asOf cutoff applied (`null` = none). */
    asOfDate: string | null;
    /** Per-source quality signals (requested/succeeded/fieldsPresent/warnings/degraded). */
    sourceQuality: SourceQualityEntry[];
}
/** The background-branch canonical value: a typed handle, never prose to parse. */
export interface BackgroundValue {
    kind: 'background';
    jobId: string;
}
/** The multi-fund fan-out canonical value. */
export interface SummaryValue {
    kind: 'summary';
    funds: FundRunSummaryEntry[];
    /** Fund codes whose run failed (the summary's declared gaps). */
    gaps: string[];
}
/** All canonical value shapes of one `fund_research` call. */
export type ResearchToolValue = ResearchValue | BackgroundValue | SummaryValue;
/**
 * Build the `fund_research` tool definition.
 * @param deps - shared tool dependencies.
 * @returns the registry-ready tool definition.
 */
export declare function buildResearchTool(deps: ToolDeps): import("@deepseek-ai/dsh-tools").ToolDefinition;
//# sourceMappingURL=research.d.ts.map
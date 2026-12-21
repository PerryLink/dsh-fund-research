/**
 * The `fund_compare` tool: acquire (or reuse) snapshots for two to eight funds,
 * align them on a common date, compute aligned-window metrics and top-holding
 * overlap, and seal a versioned comparison directory with the full snapshots.
 * Research only — no recommendation. Deterministic computations; failures are
 * isolated per fund and declared.
 * @module dsh-fund-research/tools/compare
 */
import type { FundHeadline } from '../headline.js';
import { type CommonHolding, type ComparisonWindow, type ComparisonWindowKey } from '../comparison.js';
import { type ToolDeps } from './shared.js';
/** The background-job kind this producer registers (declaration-merged into JobKindMap). */
export declare const FUND_COMPARE_JOB_KIND: "fund-compare";
declare module '@deepseek-ai/dsh-jobs' {
    interface JobKindMap {
        'fund-compare': typeof FUND_COMPARE_JOB_KIND;
    }
}
/** One successful fund in the canonical comparison value. */
export interface FundCompareValueFund {
    code: string;
    name: string;
    /** Workspace-relative path of the sealed per-fund snapshot copy. */
    snapshotPath: string;
    snapshotSha256: string;
    live: boolean;
    gaps: string[];
    headline: FundHeadline;
    window: ComparisonWindow | null;
}
/** Canonical value of one `fund_compare` call. */
export interface FundCompareValue {
    kind: 'comparison';
    version: string;
    reportPath: string;
    dataPath: string;
    manifestPath: string;
    reportSha256: string;
    dataSha256: string;
    manifestSha256: string;
    commonEndDate: string;
    windowKey: ComparisonWindowKey;
    windowLabel: string;
    asOfDate: string | null;
    funds: FundCompareValueFund[];
    commonHoldings: CommonHolding[];
    gaps: string[];
    failed: Array<{
        code: string;
        error: string;
    }>;
}
/**
 * Build the `fund_compare` tool definition.
 * @param deps - shared tool dependencies.
 * @returns the registry-ready tool definition.
 */
export declare function buildCompareTool(deps: ToolDeps): import("@deepseek-ai/dsh-tools").ToolDefinition;
//# sourceMappingURL=compare.d.ts.map
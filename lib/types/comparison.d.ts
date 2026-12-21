/**
 * Deterministic multi-fund comparison over already-computed snapshots:
 * a common date cutoff, one aligned lookback window, and top-holding overlap.
 * Pure functions; the tool writes the sealed comparison artifacts around them.
 * @module dsh-fund-research/comparison
 */
import type { FundSnapshot, NavPoint } from './model.js';
import { type FundHeadline } from './headline.js';
import { windowMetrics } from './metrics/performance.js';
/** Supported aligned comparison windows. */
export type ComparisonWindowKey = '1y' | '3y' | 'all';
/** One aligned window definition. */
export interface ComparisonWindowSpec {
    key: ComparisonWindowKey;
    label: string;
    /** Calendar-day lookback from the common end; `null` means full history. */
    lookbackDays: number | null;
}
/** The three aligned windows exposed by `fund_compare`. */
export declare const COMPARISON_WINDOWS: Record<ComparisonWindowKey, ComparisonWindowSpec>;
/** One compact aligned-window result. */
export interface ComparisonWindow {
    label: string;
    start: string;
    end: string;
    days: number;
    periodReturnPct: number;
    annualizedReturnPct: number;
    volatilityPct: number;
    maxDrawdownPct: number;
    sharpe: number;
}
/** One fund row in the comparison. */
export interface ComparisonFundRow {
    code: string;
    name: string;
    headline: FundHeadline;
    /** Aligned-window metrics; `null` when the fund has fewer than two points in the common window. */
    window: ComparisonWindow | null;
    gaps: string[];
}
/** One stock held by at least two funds in the compared top-10 sets. */
export interface CommonHolding {
    code: string;
    name: string;
    /** Number of compared funds holding the stock in their top-10. */
    funds: number;
    /** Sum of the per-fund top-holding NAV weights (percentage points). */
    combinedNavPct: number;
    /** Per-fund top-holding weights. */
    perFund: Array<{
        code: string;
        navPct: number;
    }>;
}
/** Pure comparison result. */
export interface ComparisonResult {
    commonEnd: number;
    commonEndDate: string;
    window: ComparisonWindowSpec;
    rows: ComparisonFundRow[];
    commonHoldings: CommonHolding[];
    /** Alignment gaps (for example a fund without two points in the common window). */
    gaps: string[];
}
/**
 * The earliest latest-NAV instant among snapshots: the common comparison end.
 * @param snapshots - snapshots with non-empty NAV series.
 * @returns the common end instant.
 */
export declare function commonNavEnd(snapshots: readonly FundSnapshot[]): number;
/**
 * NAV points of one snapshot inside a common aligned window.
 * @param snapshot - the fund snapshot.
 * @param commonEnd - common end instant.
 * @param window - aligned window definition.
 * @returns points on or before the common end and inside the lookback.
 */
export declare function alignedNavPoints(snapshot: FundSnapshot, commonEnd: number, window: ComparisonWindowSpec): NavPoint[];
/** Compact a full window metric for the comparison/portfolio output. */
export declare function compactComparisonWindow(metric: ReturnType<typeof windowMetrics>): ComparisonWindow;
/**
 * Compare already-computed snapshots over a common aligned window.
 * @param snapshots - one snapshot per fund (at least one; `fund_compare` requires two).
 * @param riskFreeRate - annual risk-free rate for the Sharpe ratio.
 * @param window - aligned window definition.
 * @param commonHoldingLimit - maximum common holdings rows (default 20).
 * @returns the deterministic comparison.
 */
export declare function compareSnapshots(snapshots: readonly FundSnapshot[], riskFreeRate: number, window: ComparisonWindowSpec, commonHoldingLimit?: number): ComparisonResult;
//# sourceMappingURL=comparison.d.ts.map
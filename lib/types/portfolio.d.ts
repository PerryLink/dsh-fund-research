/**
 * Deterministic equal/weighted fund-portfolio analysis over already-computed
 * snapshots: one common date cutoff, one aligned lookback window, a
 * constant-weight portfolio NAV series, and weighted top-10 holding exposure.
 * Pure functions; the tool writes the sealed portfolio artifacts around them.
 * @module dsh-fund-research/portfolio
 */
import type { FundSnapshot } from './model.js';
import { type ComparisonFundRow, type ComparisonWindow, type ComparisonWindowSpec } from './comparison.js';
/** One weighted fund input. */
export interface PortfolioFundInput {
    code: string;
    weight: number;
    snapshot: FundSnapshot;
}
/** One weighted top-holding exposure row. */
export interface PortfolioExposure {
    code: string;
    name: string;
    /** Weight × top-holding NAV weight, summed across funds (percentage points). */
    weightedNavPct: number;
    funds: Array<{
        code: string;
        weight: number;
        navPct: number;
    }>;
}
/** Pure portfolio result. */
export interface PortfolioResult {
    commonEnd: number;
    commonEndDate: string;
    window: ComparisonWindowSpec;
    rows: ComparisonFundRow[];
    /** Constant-weight portfolio metrics over the common-date intersection; `null` when data is insufficient. */
    portfolioWindow: ComparisonWindow | null;
    exposures: PortfolioExposure[];
    gaps: string[];
}
/**
 * Analyze a weighted fund portfolio over a common aligned window.
 * @param inputs - weighted snapshots; weights must be positive and sum to one.
 * @param riskFreeRate - annual risk-free rate for Sharpe.
 * @param window - aligned window definition.
 * @param exposureLimit - maximum exposed top holdings (default 20).
 * @returns the deterministic portfolio analysis.
 */
export declare function analyzePortfolio(inputs: readonly PortfolioFundInput[], riskFreeRate: number, window: ComparisonWindowSpec, exposureLimit?: number): PortfolioResult;
//# sourceMappingURL=portfolio.d.ts.map
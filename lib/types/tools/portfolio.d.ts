/**
 * The `fund_portfolio` tool: analyze a user-weighted portfolio of one to eight
 * funds over one common aligned window, including a constant-weight portfolio
 * NAV series and weighted top-10 holding exposure. All inputs must resolve; the
 * tool does not silently renormalize missing funds. Research only — no
 * allocation recommendation.
 * @module dsh-fund-research/tools/portfolio
 */
import type { FundHeadline } from '../headline.js';
import { type ComparisonWindow, type ComparisonWindowKey } from '../comparison.js';
import { type PortfolioExposure } from '../portfolio.js';
import { type ToolDeps } from './shared.js';
/** The background-job kind this producer registers (declaration-merged into JobKindMap). */
export declare const FUND_PORTFOLIO_JOB_KIND: "fund-portfolio";
declare module '@deepseek-ai/dsh-jobs' {
    interface JobKindMap {
        'fund-portfolio': typeof FUND_PORTFOLIO_JOB_KIND;
    }
}
/** One portfolio fund in the canonical value. */
export interface FundPortfolioValueFund {
    code: string;
    name: string;
    weight: number;
    snapshotPath: string;
    snapshotSha256: string;
    live: boolean;
    gaps: string[];
    headline: FundHeadline;
    window: ComparisonWindow | null;
}
/** Canonical value of one `fund_portfolio` call. */
export interface FundPortfolioValue {
    kind: 'portfolio';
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
    funds: FundPortfolioValueFund[];
    portfolioWindow: ComparisonWindow | null;
    exposures: PortfolioExposure[];
    gaps: string[];
}
/**
 * Build the `fund_portfolio` tool definition.
 * @param deps - shared tool dependencies.
 * @returns the registry-ready tool definition.
 */
export declare function buildPortfolioTool(deps: ToolDeps): import("@deepseek-ai/dsh-tools").ToolDefinition;
//# sourceMappingURL=portfolio.d.ts.map
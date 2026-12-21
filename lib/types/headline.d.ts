/**
 * Compact, deterministic headline of one fund snapshot. The headline is the
 * bounded structured form of the snapshot returned to programmatic callers
 * (PTC / host services) and to the browser card; the full evidence remains the
 * sealed `snapshot.json` and `report.md`.
 * @module dsh-fund-research/headline
 */
import type { FundSnapshot } from './model.js';
/** One performance row in a headline. */
export interface HeadlineWindow {
    label: string;
    periodReturnPct: number;
    annualizedReturnPct: number;
    volatilityPct: number;
    maxDrawdownPct: number;
    sharpe: number;
}
/** One top holding in a headline. */
export interface HeadlineHolding {
    code: string;
    name: string;
    navPct: number;
}
/** One distribution row in a headline. */
export interface HeadlineDistributionRow {
    label: string;
    pct: number;
}
/** One benchmark row in a headline. */
export interface HeadlineBenchmarkRow {
    label: string;
    valuePct: number;
    fundPct: number;
    excessPct: number;
}
/** One sampled NAV point for an inline sparkline. */
export interface HeadlineNavPoint {
    t: number;
    nav: number;
}
/** Bounded structured summary of one fund snapshot. */
export interface FundHeadline {
    code: string;
    name: string;
    asOfDate: string | null;
    latestNav: number;
    latestDate: string;
    windows: HeadlineWindow[];
    holdings: {
        top3Pct: number;
        top10Pct: number;
        hhi: number;
        top: HeadlineHolding[];
    } | null;
    style: {
        sizeDistribution: HeadlineDistributionRow[];
        valueDistribution: HeadlineDistributionRow[];
        coverage: string;
    } | null;
    manager: {
        name: string;
        tenureStart: string | null;
        tenureReturnPct: number | null;
        managedFundCount: number | null;
        beatPeerCount: number | null;
    };
    benchmark: HeadlineBenchmarkRow[];
    latestScaleYi: number | null;
    assetAllocation: {
        date: string;
        stockPct: number;
        bondPct: number;
        cashPct: number;
    } | null;
    sparkline: HeadlineNavPoint[];
}
/** Project a snapshot into its bounded structured headline. */
export declare function headlineOf(snapshot: FundSnapshot): FundHeadline;
//# sourceMappingURL=headline.d.ts.map
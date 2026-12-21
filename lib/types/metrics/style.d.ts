/**
 * Simplified size-value style attribution over the top-10 holdings. Size uses
 * total market capitalization against fixed bands plus a within-holdings
 * quintile rank (1 = largest); valuation uses the dynamic PE against fixed
 * bands. Both band systems are fixed estimation口径 (no full-market
 * distribution is consulted) and the report labels them as such. Pure
 * functions.
 * @module dsh-fund-research/metrics/style
 */
import type { HoldingRow, QuoteMap, StyleMetrics } from '../model.js';
/** Absolute size bands on total market cap (亿元): 大盘 ≥ 1000, 中盘 300-1000, 小盘 < 300. */
export declare const SIZE_BANDS: readonly [{
    readonly label: "大盘";
    readonly minYi: 1000;
}, {
    readonly label: "中盘";
    readonly minYi: 300;
}, {
    readonly label: "小盘";
    readonly minYi: 0;
}];
/** Valuation bands on dynamic PE: 深度价值 < 15, 价值 15-25, 均衡 25-40, 成长 ≥ 40. */
export declare const VALUE_BANDS: readonly [{
    readonly label: "深度价值";
    readonly maxPe: 15;
}, {
    readonly label: "价值";
    readonly maxPe: 25;
}, {
    readonly label: "均衡";
    readonly maxPe: 40;
}, {
    readonly label: "成长";
    readonly maxPe: number;
}];
/** One hundred million yuan — the market-cap display unit (亿元). */
export declare const YI_YUAN = 100000000;
/** Classify one market cap (yuan) into an absolute size band. */
export declare function sizeBandOf(totalMarketCap: number): string;
/** Classify one dynamic PE into a valuation band. */
export declare function valueBandOf(peDynamic: number): string;
/**
 * Attribute the fund's style over the quoted top-10 holdings. Holdings without
 * a quote are excluded from the rows and counted in the coverage string.
 * @param holdings - current-quarter top-10 rows.
 * @param quotes - per-stock valuation quotes keyed by secid.
 * @param secidOf - code → secid mapping (injected for tests).
 * @returns the style metrics.
 */
export declare function styleMetrics(holdings: readonly HoldingRow[], quotes: QuoteMap, secidOf: (code: string) => string): StyleMetrics;
//# sourceMappingURL=style.d.ts.map
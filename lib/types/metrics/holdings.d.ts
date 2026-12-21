/**
 * Deterministic holdings-penetration metrics over the F10 top-10 holdings:
 * aggregate concentration (top-3/top-10), the Herfindahl-Hirschman index,
 * industry distribution from a replaceable local code→industry mapping, and
 * the quarter-over-quarter top-10 comparison. Pure functions.
 * @module dsh-fund-research/metrics/holdings
 */
import type { HoldingRow, HoldingsMetrics } from '../model.js';
/**
 * Built-in stock-code → industry mapping for the liquor-sector sample and a
 * small set of common A-share names. The mapping is deliberately a plain
 * replaceable data table: extend or replace it via the plugin's data file.
 * Codes absent from the table classify as `未映射`.
 */
export declare const BUILTIN_INDUSTRY_MAP: Readonly<Record<string, string>>;
/** The industry label used for unmapped codes. */
export declare const UNMAPPED_INDUSTRY = "\u672A\u6620\u5C04";
/**
 * Compute concentration and distribution metrics over the current top-10.
 * @param rows - current-quarter holding rows (any order).
 * @param previousRows - previous-quarter rows (empty when unavailable).
 * @param industryMap - code → industry mapping (defaults to {@link BUILTIN_INDUSTRY_MAP}).
 * @returns the holdings metrics.
 */
export declare function holdingsMetrics(rows: readonly HoldingRow[], previousRows: readonly HoldingRow[], industryMap?: Readonly<Record<string, string>>): HoldingsMetrics;
//# sourceMappingURL=holdings.d.ts.map
/**
 * Deterministic performance decomposition over the daily unit-NAV series:
 * period return, annualized return, annualized volatility, maximum drawdown,
 * and the Sharpe ratio. Pure functions — the model never computes these by
 * hand. Windows are calendar-day based (成立以来 / 近3年 / 近1年); returns
 * compound over daily NAV ratios, volatility annualizes with
 * `√tradingDaysPerYear`, and annualized return uses calendar days.
 * @module dsh-fund-research/metrics/performance
 */
import type { NavPoint, WindowMetrics } from '../model.js';
/** Trading days per year used to annualize volatility (A-share convention). */
export declare const TRADING_DAYS_PER_YEAR = 250;
/** Calendar days per year used to annualize returns. */
export declare const CALENDAR_DAYS_PER_YEAR = 365;
/** Format epoch milliseconds as a YYYY-MM-DD date in China Standard Time. */
export declare function dateOf(t: number): string;
/** Round to 4 decimal places for stable, reproducible report numbers. */
export declare function round4(value: number): number;
/**
 * Compute the metrics of one NAV window.
 * @param points - daily NAV points inside the window, oldest first (≥2).
 * @param label - window label for the report.
 * @param riskFreeRate - annual risk-free rate (fraction, e.g. 0.02).
 * @returns the window metrics.
 */
export declare function windowMetrics(points: readonly NavPoint[], label: string, riskFreeRate: number): WindowMetrics;
/** A named computation window: 成立以来 / 近3年 / 近1年. */
export interface WindowSpec {
    label: string;
    /** Calendar days back from the latest point; `null` means full history. */
    lookbackDays: number | null;
}
/** The standard decomposition windows. */
export declare const STANDARD_WINDOWS: readonly WindowSpec[];
/**
 * Decompose one NAV series into the standard windows. A window whose lookback
 * covers the whole history collapses into the full-history window (no
 * duplicate rows); a window with fewer than 2 points is skipped.
 * @param navTrend - the full daily NAV series, oldest first.
 * @param riskFreeRate - annual risk-free rate (fraction).
 * @param windows - window specs (defaults to {@link STANDARD_WINDOWS}).
 * @returns the per-window metrics in spec order.
 */
export declare function decomposePerformance(navTrend: readonly NavPoint[], riskFreeRate: number, windows?: readonly WindowSpec[]): WindowMetrics[];
//# sourceMappingURL=performance.d.ts.map
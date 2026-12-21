/**
 * Minimal walk-forward out-of-sample stability summary over the daily NAV
 * series: deterministic rolling-window statistics (window count, sign
 * persistence of in-window return and Sharpe, and the mean/std of both) — pure
 * math over the sealed snapshot, zero network and zero model. The rendered
 * section declares it is statistical description only, never a prediction.
 * @module dsh-fund-research/walkforward
 */
import type { NavPoint } from './model.js';
/** Fixed rolling-window length in trading days (methodology constant, not a deployment tunable). */
export declare const WALK_FORWARD_WINDOW_DAYS = 20;
/** The walk-forward summary (minimal form). */
export interface WalkForwardSummary {
    /** Number of rolling windows evaluated. */
    windowCount: number;
    /** Window length in trading days. */
    windowSize: number;
    /** Fraction of windows with a positive in-window return (0..1). */
    returnSignPersistence: number;
    /** Fraction of windows with a positive Sharpe ratio (0..1). */
    sharpeSignPersistence: number;
    /** Mean of in-window returns (%). */
    returnMeanPct: number;
    /** Standard deviation of in-window returns (%). */
    returnStdPct: number;
    /** Mean of in-window Sharpe ratios. */
    sharpeMean: number;
    /** Standard deviation of in-window Sharpe ratios. */
    sharpeStd: number;
}
/**
 * Compute the rolling walk-forward summary. Returns `null` (a gap) when the
 * series is shorter than the window.
 * @param navTrend - the daily NAV series, oldest first.
 * @param riskFreeRate - annual risk-free rate for the Sharpe ratio.
 * @param windowSize - rolling window length in trading days (defaults to {@link WALK_FORWARD_WINDOW_DAYS}).
 * @returns the summary, or `null` when insufficient.
 */
export declare function walkForwardSummary(navTrend: readonly NavPoint[], riskFreeRate: number, windowSize?: number): WalkForwardSummary | null;
/** Render the 样本外稳定性摘要 section; a `null` summary is a declared gap. */
export declare function renderWalkForwardSection(summary: WalkForwardSummary | null): string;
//# sourceMappingURL=walkforward.d.ts.map
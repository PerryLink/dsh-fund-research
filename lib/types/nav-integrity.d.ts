/**
 * v2.0 P0 integrity & concurrency helpers for `dsh-fund-research`:
 * - Enforces adjusted NAV (`复权单位净值`) basis, `as_of_date`, `benchmark_code`,
 *   and T+1/T+2 `stale_flag` checks.
 * - Provides bounded 2–3 concurrency rate-limit + jitter execution for batch
 *   `fund_compare` / `fund_portfolio` fetches.
 *
 * @module dsh-fund-research/nav-integrity
 */
import type { NavPoint } from './model.js';
/** Canonical NAV basis required for multi-period performance & drawdown metrics. */
export declare const NAV_BASIS_ADJUSTED: "\u590D\u6743\u5355\u4F4D\u51C0\u503C";
export type NavBasis = '复权单位净值' | '单位净值' | '累计净值';
export interface NavIntegrityMeta {
    readonly navBasis: NavBasis;
    readonly asOfDate: string;
    readonly benchmarkCode: string;
    readonly latestNavDate: string | null;
    readonly lagCalendarDays: number;
    readonly staleFlag: boolean;
    readonly warnings: readonly string[];
}
/**
 * Evaluate NAV basis, `as_of_date`, `benchmark_code`, and T+1/T+2 staleness.
 * Default max lag is 4 calendar days (covers weekend + T+1/T+2 settlement).
 */
export declare function evaluateNavIntegrity(navTrend: readonly NavPoint[], options: {
    readonly navBasis?: NavBasis;
    readonly asOfDate: string;
    readonly benchmarkCode: string;
    readonly maxLagCalendarDays?: number;
}): NavIntegrityMeta;
export interface ConcurrencyOptions {
    /** Max concurrent workers; clamped to 1..3 (default 2) to stay polite to upstream endpoints. */
    readonly concurrency?: number;
    /** Base delay (ms) between task launches per worker (default 0). */
    readonly minDelayMs?: number;
    /** Random jitter (ms) added to delay (default 0). */
    readonly jitterMs?: number;
    /** Injectable sleep for deterministic tests. */
    readonly sleepImpl?: (ms: number) => Promise<void>;
    /** Injectable RNG (0..1) for deterministic tests. */
    readonly randomImpl?: () => number;
}
/**
 * Execute an async worker across items with bounded concurrency (clamped to
 * 1..3) and optional polite rate-limit jitter, preserving input order.
 */
export declare function mapWithConcurrencyLimit<T, R>(items: readonly T[], worker: (item: T, index: number) => Promise<R>, options?: ConcurrencyOptions): Promise<R[]>;
//# sourceMappingURL=nav-integrity.d.ts.map
/**
 * Deterministic multi-fund comparison over already-computed snapshots:
 * a common date cutoff, one aligned lookback window, and top-holding overlap.
 * Pure functions; the tool writes the sealed comparison artifacts around them.
 * @module dsh-fund-research/comparison
 */
import { headlineOf } from "./headline.js";
import { CALENDAR_DAYS_PER_YEAR, dateOf, round4, windowMetrics } from "./metrics/performance.js";
/** The three aligned windows exposed by `fund_compare`. */
export const COMPARISON_WINDOWS = {
    '1y': { key: '1y', label: '近1年', lookbackDays: CALENDAR_DAYS_PER_YEAR },
    '3y': { key: '3y', label: '近3年', lookbackDays: 3 * CALENDAR_DAYS_PER_YEAR },
    all: { key: 'all', label: '成立以来', lookbackDays: null },
};
/**
 * The earliest latest-NAV instant among snapshots: the common comparison end.
 * @param snapshots - snapshots with non-empty NAV series.
 * @returns the common end instant.
 */
export function commonNavEnd(snapshots) {
    const ends = snapshots.map(snapshot => snapshot.raw.navTrend.at(-1)?.t);
    if (ends.some(end => end === undefined))
        throw new Error('comparison snapshot has an empty NAV series');
    return Math.min(...ends.filter((end) => end !== undefined));
}
/**
 * NAV points of one snapshot inside a common aligned window.
 * @param snapshot - the fund snapshot.
 * @param commonEnd - common end instant.
 * @param window - aligned window definition.
 * @returns points on or before the common end and inside the lookback.
 */
export function alignedNavPoints(snapshot, commonEnd, window) {
    const lookbackMs = window.lookbackDays === null ? null : window.lookbackDays * 86_400_000;
    return snapshot.raw.navTrend.filter(point => point.t <= commonEnd && (lookbackMs === null || point.t >= commonEnd - lookbackMs));
}
/** Compact a full window metric for the comparison/portfolio output. */
export function compactComparisonWindow(metric) {
    return {
        label: metric.label,
        start: metric.start,
        end: metric.end,
        days: metric.days,
        periodReturnPct: metric.periodReturnPct,
        annualizedReturnPct: metric.annualizedReturnPct,
        volatilityPct: metric.volatilityPct,
        maxDrawdownPct: metric.maxDrawdownPct,
        sharpe: metric.sharpe,
    };
}
/** Aggregate top-10 holdings across snapshots, retaining stocks held by at least two funds. */
function commonHoldingsOf(snapshots, limit) {
    const map = new Map();
    for (const snapshot of snapshots) {
        for (const row of snapshot.raw.holdings?.rows ?? []) {
            const entry = map.get(row.code) ?? { name: row.name, funds: new Set(), combinedNavPct: 0, perFund: [] };
            entry.name = row.name;
            entry.funds.add(snapshot.code);
            entry.combinedNavPct += row.navPct;
            entry.perFund.push({ code: snapshot.code, navPct: row.navPct });
            map.set(row.code, entry);
        }
    }
    return [...map.entries()]
        .filter(([, entry]) => entry.funds.size >= 2)
        .map(([code, entry]) => ({
        code,
        name: entry.name,
        funds: entry.funds.size,
        combinedNavPct: round4(entry.combinedNavPct),
        perFund: entry.perFund,
    }))
        .sort((a, b) => b.funds - a.funds || b.combinedNavPct - a.combinedNavPct || a.code.localeCompare(b.code))
        .slice(0, limit);
}
/**
 * Compare already-computed snapshots over a common aligned window.
 * @param snapshots - one snapshot per fund (at least one; `fund_compare` requires two).
 * @param riskFreeRate - annual risk-free rate for the Sharpe ratio.
 * @param window - aligned window definition.
 * @param commonHoldingLimit - maximum common holdings rows (default 20).
 * @returns the deterministic comparison.
 */
export function compareSnapshots(snapshots, riskFreeRate, window, commonHoldingLimit = 20) {
    if (snapshots.length === 0)
        throw new Error('comparison needs at least one snapshot');
    const commonEnd = commonNavEnd(snapshots);
    const gaps = [];
    const rows = snapshots.map(snapshot => {
        const points = alignedNavPoints(snapshot, commonEnd, window);
        let aligned = null;
        if (points.length < 2)
            gaps.push(`aligned-window:${snapshot.code}`);
        else {
            try {
                aligned = compactComparisonWindow(windowMetrics(points, window.label, riskFreeRate));
            }
            catch (error) {
                gaps.push(`aligned-window:${snapshot.code}:${error instanceof Error ? error.message : String(error)}`);
            }
        }
        return {
            code: snapshot.code,
            name: snapshot.name,
            headline: headlineOf(snapshot),
            window: aligned,
            gaps: snapshot.gaps,
        };
    });
    return {
        commonEnd,
        commonEndDate: dateOf(commonEnd),
        window,
        rows,
        commonHoldings: commonHoldingsOf(snapshots, commonHoldingLimit),
        gaps,
    };
}
//# sourceMappingURL=comparison.js.map
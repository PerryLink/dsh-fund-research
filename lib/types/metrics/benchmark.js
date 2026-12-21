/**
 * Deterministic benchmark/peer comparison: fold the source-published
 * profit-comparison triple (任期收益 / 同类平均 / 沪深300) and the manager's
 * managed-funds scoreboard into one benchmark block. Pure functions — the
 * model never computes a ranking by hand, and every number traces to
 * `raw.manager.*` in the sealed snapshot.
 * @module dsh-fund-research/metrics/benchmark
 */
import { round4 } from "./performance.js";
/** The published label of the fund's own tenure return in the profit comparison. */
const TENURE_LABEL = '任期收益';
/**
 * Build the benchmark/peer comparison from the already-computed manager
 * metrics and the manager-history source. The fund's tenure return is the
 * baseline; every other profit-comparison entry (同类平均, 沪深300, …) becomes a
 * row with the fund's excess return. Peer-rank stats aggregate the published
 * per-fund `peerRank`/`peerTotal` values.
 * @param history - the F10 manager history (`null` when a gap).
 * @param manager - the computed manager metrics.
 * @returns the benchmark comparison (rows are empty and peerRank null when sources gap).
 */
export function benchmarkMetrics(history, manager) {
    const tenureReturnPct = manager.tenureReturnPct;
    const rows = [];
    for (const entry of manager.profitComparison) {
        if (entry.label === TENURE_LABEL || tenureReturnPct === null || entry.valuePct === null)
            continue;
        rows.push({
            label: entry.label,
            valuePct: entry.valuePct,
            fundPct: tenureReturnPct,
            excessPct: round4(tenureReturnPct - entry.valuePct),
        });
    }
    const managedFunds = history?.managedFunds ?? [];
    let peerRank = null;
    if (manager.managedFundCount !== null) {
        const ranked = managedFunds.filter(fund => fund.peerRank > 0 && fund.peerTotal > 0);
        const avgRank = ranked.length > 0 ? round4(ranked.reduce((sum, fund) => sum + fund.peerRank, 0) / ranked.length) : null;
        const avgTotal = ranked.length > 0 ? round4(ranked.reduce((sum, fund) => sum + fund.peerTotal, 0) / ranked.length) : null;
        peerRank = {
            managedFundCount: manager.managedFundCount,
            beatPeerCount: manager.beatPeerCount ?? 0,
            avgRank,
            avgTotal,
        };
    }
    return { tenureReturnPct, rows, peerRank };
}
//# sourceMappingURL=benchmark.js.map
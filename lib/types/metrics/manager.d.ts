/**
 * Deterministic manager-profile metrics: the incumbent's tenure facts from the
 * F10 history page plus the managed-funds scoreboard (funds beating their peer
 * average) and the pingzhongdata profit comparison. Pure functions.
 * @module dsh-fund-research/metrics/manager
 */
import type { ManagerHistory, ManagerMetrics, ManagerSummary } from '../model.js';
/**
 * Fold the manager sources into the profile metrics. History fields stay
 * `null` when the F10 manager page is a declared gap — the report section
 * renders the gap instead of inventing tenure facts.
 * @param summary - the pingzhongdata manager block.
 * @param history - the F10 manager history (`null` when a gap).
 * @returns the manager metrics.
 */
export declare function managerMetrics(summary: ManagerSummary, history: ManagerHistory | null): ManagerMetrics;
//# sourceMappingURL=manager.d.ts.map
/**
 * The `fund_snapshot` tool: a light snapshot card for one fund (latest NAV,
 * published stage returns, scale, manager, top-3 holdings), sealed with its
 * snapshot into the fund's day directory. Research only — not investment
 * advice.
 * @module dsh-fund-research/tools/snapshot
 */
import { type SourceQualityEntry } from '../discovery.js';
import { type ToolDeps } from './shared.js';
/** The canonical value of one `fund_snapshot` call. */
export interface SnapshotCardValue {
    code: string;
    name: string;
    /** Latest NAV date (YYYY-MM-DD). */
    asOf: string;
    latestNav: number;
    /** Published stage returns (percent strings). */
    returns: {
        month1: string;
        month3: string;
        month6: string;
        year1: string;
    };
    /** Latest scale in 亿元; `null` when the source published none. */
    latestScaleYi: number | null;
    manager: string;
    top3: {
        code: string;
        name: string;
        navPct: number;
    }[];
    gaps: string[];
    /** Whether the snapshot came from live fetches. */
    live: boolean;
    /** Whether the offline read path served this call. */
    offline: boolean;
    /** asOf cutoff applied (`null` = none). */
    asOfDate: string | null;
    /** Per-source quality signals (requested/succeeded/fieldsPresent/warnings/degraded). */
    sourceQuality: SourceQualityEntry[];
    /** Day-directory version stamp (`YYYYMMDD-snapshot`). */
    version: string;
    cardPath: string;
    snapshotPath: string;
}
/**
 * Build the `fund_snapshot` tool definition.
 * @param deps - shared tool dependencies.
 * @returns the registry-ready tool definition.
 */
export declare function buildSnapshotTool(deps: ToolDeps): import("@deepseek-ai/dsh-tools").ToolDefinition;
//# sourceMappingURL=snapshot.d.ts.map
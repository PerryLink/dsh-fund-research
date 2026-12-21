/**
 * Read-only report lookup over the sealed workspace artifacts. Shared by the
 * optional `ctx.fundResearch` service and the `/fund-research` command.
 * @module dsh-fund-research/reports
 */
import type { ResolvedConfig } from './config.js';
import type { FundSnapshot } from './model.js';
import { type FundHeadline } from './headline.js';
/** One sealed report in the workspace ledger. */
export interface FundReportSummary {
    code: string;
    /** Published fund name from the sealed manifest, when readable. */
    name: string | null;
    version: string;
    sealedAt: number;
    reportSha256: string;
    /** Workspace-relative report path (POSIX separators). */
    reportPath: string;
    gaps: string[];
}
/**
 * List the latest sealed report per fund, newest first, optionally filtered
 * by a code/name substring.
 * @param config - resolved plugin config.
 * @param cwd - session workspace root.
 * @param limit - maximum number of funds to return (1..100).
 * @param filter - optional case-insensitive substring.
 * @returns report summaries, newest first.
 */
export declare function listFundReports(config: ResolvedConfig, cwd: string, limit?: number, filter?: string): Promise<FundReportSummary[]>;
/** Read the newest sealed snapshot for one fund from the workspace (none -> null). */
export declare function latestFundSnapshot(config: ResolvedConfig, cwd: string, code: string): Promise<FundSnapshot | null>;
/** Read one fund's compact headline from the newest sealed snapshot. */
export declare function latestFundHeadline(config: ResolvedConfig, cwd: string, code: string): Promise<FundHeadline | null>;
//# sourceMappingURL=reports.d.ts.map
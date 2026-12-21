/**
 * Read-only programmatic surface (`ctx.fundResearch`) for sibling plugins and
 * future UI. It reads the same sealed workspace artifacts as the tools; it does
 * not fetch, bypass provenance checks or write files.
 * @module dsh-fund-research/service
 */
import { Service } from '@deepseek-ai/cordis';
import type { Context } from '@deepseek-ai/cordis';
import type { ResolvedConfig } from './config.js';
import type { FundSnapshot } from './model.js';
import type { FundHeadline } from './headline.js';
import { type FundReportSummary } from './reports.js';
declare module '@deepseek-ai/cordis' {
    interface Context {
        /** Read-only fund-research report, snapshot and headline lookup. */
        fundResearch: FundResearchService;
    }
}
/** Service facade over the plugin's read-only sealed-artifact lookup. */
export declare class FundResearchService extends Service {
    private readonly config;
    /**
     * @param ctx - service context.
     * @param config - resolved plugin config.
     */
    constructor(ctx: Context, config: ResolvedConfig);
    /**
     * List the latest sealed report per fund in one workspace, newest first.
     * @param cwd - session workspace root.
     * @param filter - optional code/name substring.
     * @param limit - maximum funds to return (default 20).
     * @returns report summaries.
     */
    listReports(cwd: string, filter?: string, limit?: number): Promise<FundReportSummary[]>;
    /**
     * Read one fund's newest sealed snapshot from the workspace.
     * @param cwd - session workspace root.
     * @param code - six-digit fund code.
     * @returns the sealed snapshot, or `null` when none is present for the
     * configured risk-free rate.
     */
    latestSnapshot(cwd: string, code: string): Promise<FundSnapshot | null>;
    /**
     * Read one fund's compact headline from the newest sealed snapshot.
     * @param cwd - session workspace root.
     * @param code - six-digit fund code.
     * @returns the headline, or `null` when no matching snapshot exists.
     */
    latestHeadline(cwd: string, code: string): Promise<FundHeadline | null>;
}
//# sourceMappingURL=service.d.ts.map
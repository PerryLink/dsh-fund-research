/**
 * Read-only programmatic surface (`ctx.fundResearch`) for sibling plugins and
 * future UI. It reads the same sealed workspace artifacts as the tools; it does
 * not fetch, bypass provenance checks or write files.
 * @module dsh-fund-research/service
 */
import { Service } from '@deepseek-ai/cordis';
import { latestFundHeadline, latestFundSnapshot, listFundReports, } from "./reports.js";
/** Service facade over the plugin's read-only sealed-artifact lookup. */
export class FundResearchService extends Service {
    config;
    /**
     * @param ctx - service context.
     * @param config - resolved plugin config.
     */
    constructor(ctx, config) {
        super(ctx, 'fundResearch');
        this.config = config;
    }
    /**
     * List the latest sealed report per fund in one workspace, newest first.
     * @param cwd - session workspace root.
     * @param filter - optional code/name substring.
     * @param limit - maximum funds to return (default 20).
     * @returns report summaries.
     */
    async listReports(cwd, filter = '', limit = 20) {
        return listFundReports(this.config, cwd, limit, filter);
    }
    /**
     * Read one fund's newest sealed snapshot from the workspace.
     * @param cwd - session workspace root.
     * @param code - six-digit fund code.
     * @returns the sealed snapshot, or `null` when none is present for the
     * configured risk-free rate.
     */
    async latestSnapshot(cwd, code) {
        return latestFundSnapshot(this.config, cwd, code);
    }
    /**
     * Read one fund's compact headline from the newest sealed snapshot.
     * @param cwd - session workspace root.
     * @param code - six-digit fund code.
     * @returns the headline, or `null` when no matching snapshot exists.
     */
    async latestHeadline(cwd, code) {
        return latestFundHeadline(this.config, cwd, code);
    }
}
//# sourceMappingURL=service.js.map
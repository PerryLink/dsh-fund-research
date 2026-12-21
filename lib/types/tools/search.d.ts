/**
 * The optional `fund_search` tool: resolve a code or fund name through the
 * public Eastmoney suggestion API, without sealing a report. Search results
 * are only candidates; a full research run still requires `fund_research`.
 * @module dsh-fund-research/tools/search
 */
import type { SourceProvenance } from '../model.js';
import { type FundSearchHit } from '../sources/eastmoney.js';
import type { ToolDeps } from './shared.js';
/** Canonical value of one `fund_search` call. */
export interface FundSearchValue {
    kind: 'search';
    query: string;
    count: number;
    results: FundSearchHit[];
    source: SourceProvenance;
    offline: boolean;
}
/**
 * Build the `fund_search` tool definition.
 * @param deps - shared tool dependencies.
 * @returns the registry-ready tool definition.
 */
export declare function buildSearchTool(deps: ToolDeps): import("@deepseek-ai/dsh-tools").ToolDefinition;
//# sourceMappingURL=search.d.ts.map
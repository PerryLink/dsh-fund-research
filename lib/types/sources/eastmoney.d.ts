/**
 * Tiantian Fund (Eastmoney) public data source: polite HTTP collection plus
 * strict parsers for the `pingzhongdata` JS assignment block, the F10 holdings
 * (`jjcc`) and manager (`jjjl`) pages, and the push2 per-stock quote endpoint.
 * Parsers extract `var Data_*` assignments with a depth-aware scanner — remote
 * code is never evaluated — and fail loud naming the source and the field when
 * the upstream structure drifts.
 * @module dsh-fund-research/sources/eastmoney
 */
import type { FundRawData, FundFees, FundStageReturns, HoldingsDetail, ManagerHistory, ManagerSummary, NavPoint, PerformanceEvaluation, ScaleHistory, AssetAllocation, SourceProvenance, StockQuote } from '../model.js';
/** Browser identity required by the Tiantian Fund endpoints. */
export declare const COLLECTOR_HEADERS: {
    readonly 'User-Agent': "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
    readonly Referer: "https://fund.eastmoney.com/";
};
/** HTTP pacing/timeout/retry policy for the collector. */
export interface FetchPolicy {
    /** Minimum gap between outbound requests in milliseconds. */
    requestIntervalMs: number;
    /** Per-request timeout in milliseconds. */
    timeoutMs: number;
    /** Retries per request with exponential backoff. */
    retries: number;
}
/** A fetch failure that names the URL and the attempt budget. */
export declare class SourceFetchError extends Error {
    /** The URL that failed. */
    readonly url: string;
    constructor(
    /** The URL that failed. */
    url: string, message: string);
}
/** A parser failure that names the source document and the missing/drifted field. */
export declare class SourceParseError extends Error {
    /** Logical source name (e.g. `pingzhongdata`). */
    readonly source: string;
    /** The field whose extraction failed. */
    readonly field: string;
    constructor(
    /** Logical source name (e.g. `pingzhongdata`). */
    source: string, 
    /** The field whose extraction failed. */
    field: string, message: string);
}
/** SHA-256 (hex) of one text payload. */
export declare function sha256Of(text: string): string;
/**
 * Rate-limited fetch with timeout and exponential-backoff retries. The pacing
 * clock is module-level so every caller shares one polite schedule.
 */
export declare class PoliteFetcher {
    private readonly policy;
    private readonly fetchImpl;
    private nextSlotAt;
    private slotQueue;
    /** Reserve the next outbound slot, serializing concurrent callers. */
    private reserveSlot;
    /**
     * @param policy - pacing, timeout, and retry budget.
     * @param fetchImpl - fetch implementation (tests inject a stub).
     */
    constructor(policy: FetchPolicy, fetchImpl?: typeof fetch);
    /**
     * Fetch one URL as UTF-8 text, waiting out the shared pacing slot first.
     * @param url - the URL to fetch.
     * @param referer - the Referer header the endpoint expects.
     * @param signal - caller cancellation.
     * @returns the response text.
     */
    fetchText(url: string, referer: string, signal?: AbortSignal): Promise<string>;
}
/**
 * Extract the right-hand side of one `var NAME = ...;` assignment with a
 * depth-aware, string-aware scan. Never evaluates remote code.
 * @param src - the pingzhongdata payload text.
 * @param name - the variable name.
 * @returns the raw assignment text, or `null` when absent.
 */
export declare function extractVar(src: string, name: string): string | null;
/**
 * Parse the pingzhongdata payload into the raw snapshot sections.
 * @param text - the full `pingzhongdata/{code}.js` response text.
 * @param code - the fund code (used in error messages).
 * @returns the raw sections this source owns.
 */
export declare function parsePingzhongdata(text: string, code: string): {
    name: string;
    fees: FundFees;
    returns: FundStageReturns;
    navTrend: NavPoint[];
    manager: ManagerSummary;
    performanceEvaluation: PerformanceEvaluation;
    scaleHistory: ScaleHistory;
    assetAllocation: AssetAllocation;
};
/** Strip HTML tags and collapse whitespace; decode the entities these pages use. */
export declare function htmlText(fragment: string): string;
/**
 * Parse the F10 `jjcc` holdings payload (`var apidata={ content:"..." }`).
 * The embedded HTML carries one section per quarter; the first is current.
 * @param text - the full response text.
 * @param code - the fund code (used in error messages).
 * @returns current and previous-quarter top holdings.
 */
export declare function parseHoldingsPage(text: string, code: string): HoldingsDetail;
/**
 * Parse the F10 `jjjl` manager page: the tenure table (历任基金经理) and the
 * incumbent's managed-funds table (历任基金).
 * @param text - the full HTML page.
 * @param code - the fund code (used in error messages).
 * @returns tenure rows (newest first) and managed-fund rows.
 */
export declare function parseManagerPage(text: string, code: string): ManagerHistory;
/**
 * Parse one push2 quote response into a {@link StockQuote}. PE/PB are
 * published scaled by 100 and are descaled here.
 * @param text - the response text.
 * @param secid - the requested secid (used in error messages).
 * @returns the quote.
 */
export declare function parseQuote(text: string, secid: string): StockQuote;
/** Endpoint URLs for one fund, derived from the configured base URLs. */
export interface SourceUrls {
    pingzhongdata: string;
    holdings: string;
    managerHistory: string;
    quoteReferer: string;
    quoteBase: string;
    /** Fallback quote host ('' = disabled). */
    quoteFallbackBase: string;
}
/** Build the endpoint set for one fund code from configured base URLs. */
export declare function sourceUrls(bases: {
    eastmoneyBaseUrl: string;
    f10BaseUrl: string;
    quoteBaseUrl: string;
    quoteFallbackBaseUrl?: string;
}, code: string): SourceUrls;
/** Provenance helper: build a successful {@link SourceProvenance}. */
export declare function provenanceOk(url: string, rawText: string, fetchedAt: number): SourceProvenance;
/** Provenance helper: build a failed {@link SourceProvenance}. */
export declare function provenanceFail(url: string, error: unknown, fetchedAt: number): SourceProvenance;
/** The quote endpoint URL for one secid. */
export declare function quoteUrl(quoteBase: string, secid: string): string;
/** One fund-search suggestion returned by the public Eastmoney search API. */
export interface FundSearchHit {
    code: string;
    name: string;
    type: string;
    pinyin: string | null;
    manager: string | null;
    company: string | null;
    latestNav: number | null;
    latestDate: string | null;
}
/** Build the Eastmoney fund-search suggestion URL for one query. */
export declare function searchUrl(searchBaseUrl: string, query: string): string;
/**
 * Parse one fund-search suggestion response. Only six-digit fund records
 * (`CATEGORYDESC === '基金'`) are admitted; index or stock suggestions the
 * endpoint interleaves are skipped. Malformed or error payloads fail loud.
 * @param text - response body.
 * @returns fund suggestions in source order.
 */
export declare function parseSearchPage(text: string): FundSearchHit[];
/** Collected raw payloads for one acquisition pass. */
export interface CollectedSources {
    name: string;
    fetchedAt: number;
    sources: {
        pingzhongdata: SourceProvenance;
        holdings: SourceProvenance;
        managerHistory: SourceProvenance;
        quotes: SourceProvenance;
    };
    raw: FundRawData;
    gaps: string[];
    /** Whether at least one per-stock quote was rescued by the fallback host. */
    quoteFallbackUsed: boolean;
    /** Quote-layer coverage: holdings attempted vs quotes succeeded. */
    quoteCoverage: {
        requested: number;
        succeeded: number;
    };
}
/**
 * Acquire one fund from every configured source, collecting raw sections and
 * per-source provenance. The pingzhongdata block is required — its failure
 * aborts the acquisition loudly; the F10/quote layers degrade into declared
 * gaps instead.
 * @param fetcher - the shared polite fetcher.
 * @param urls - endpoint set for the fund.
 * @param code - six-digit fund code.
 * @param options.styleQuotes - whether to fetch per-stock valuation quotes.
 * @param options.stockSecids - secids (`1.600519`) to quote; defaults to the holdings rows.
 * @param options.signal - caller cancellation.
 * @returns the collected raw sections plus provenance and gap labels.
 */
export declare function collectFund(fetcher: PoliteFetcher, urls: SourceUrls, code: string, options: {
    styleQuotes: boolean;
    signal?: AbortSignal;
}): Promise<CollectedSources>;
/** Derive the Eastmoney secid (`1.600519` Shanghai / `0.000568` Shenzhen) from a six-digit code. */
export declare function secidOf(code: string): string;
//# sourceMappingURL=eastmoney.d.ts.map
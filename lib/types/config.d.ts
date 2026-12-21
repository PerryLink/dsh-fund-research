/**
 * Config schema and resolution for `dsh-fund-research`. Every tunable is a
 * validated {@link Config} field changeable from cordis.yml — data-source base
 * URLs, polite-collection pacing, retry budget, snapshot TTL, the risk-free
 * rate, offline mode, and the report root — so no deployment-varying choice is
 * hardcoded. The resolution step validates bounds so misconfiguration fails
 * loud at mount.
 * @module dsh-fund-research/config
 */
import z from '@deepseek-ai/schemastery';
import type { Volatile } from '@deepseek-ai/cordis';
/** A field the Loader exposes as a live Volatile reference once marked `.volatile()`. */
type LiveBoolean = boolean | Volatile<boolean>;
/** Raw plugin config — every field optional; {@link resolveConfig} supplies the defaults. */
export interface Config {
    /** Master switch. `false` mounts nothing at all. Default true. */
    enabled?: boolean;
    /**
     * Register the short fund-research role statement in the deployment-wide
     * system prompt. Default false: the section would otherwise render for every
     * session in the profile, including sessions that never call fund tools.
     */
    promptSection?: LiveBoolean;
    /** Base URL of the Tiantian Fund pingzhongdata endpoint host. */
    eastmoneyBaseUrl?: string;
    /** Base URL of the Tiantian Fund F10 host (fundf10). */
    f10BaseUrl?: string;
    /** Base URL of the Eastmoney quote host (push2) used for per-stock valuation snapshots. */
    quoteBaseUrl?: string;
    /** Base URL of the Eastmoney fund-search suggestion host. */
    searchBaseUrl?: string;
    /** Fallback quote host tried per stock when the primary fails (Eastmoney's own delayed-quote host). Empty string disables the fallback. */
    quoteFallbackBaseUrl?: string;
    /** Minimum gap between outbound requests in milliseconds (polite collection). Default 1000. */
    requestIntervalMs?: number;
    /** Per-request timeout in milliseconds. Default 15000. */
    timeoutMs?: number;
    /** Retries per request with exponential backoff. Default 2. */
    retries?: number;
    /** Storage-domain snapshot reuse window in hours; older snapshots are refetched. Default 12. */
    cacheTtlHours?: number;
    /** Annual risk-free rate for the Sharpe ratio (0..0.2). Default 0.02. */
    riskFreeRate?: number;
    /** Offline mode: never send requests; read the snapshot layer only. Default false. */
    offline?: LiveBoolean;
    /** Workspace-relative (or absolute) directory the versioned report tree is sealed into. Default `fund-reports`. */
    reportRoot?: string;
    /** Fetch per-stock valuation quotes for style attribution. Default true. */
    styleQuotes?: LiveBoolean;
}
/** Fully resolved config handed to the runtime. */
export interface ResolvedConfig {
    readonly enabled: boolean;
    readonly promptSection: boolean;
    readonly eastmoneyBaseUrl: string;
    readonly f10BaseUrl: string;
    readonly quoteBaseUrl: string;
    readonly searchBaseUrl: string;
    readonly quoteFallbackBaseUrl: string;
    readonly requestIntervalMs: number;
    readonly timeoutMs: number;
    readonly retries: number;
    readonly cacheTtlHours: number;
    readonly riskFreeRate: number;
    readonly offline: boolean;
    readonly reportRoot: string;
    readonly styleQuotes: boolean;
}
/** Schemastery schema: the loader validates and fills defaults before `apply`. */
export declare const Config: z<Schemastery.ObjectS<NoInfer<{
    enabled: z<boolean, boolean, "defined">;
    promptSection: z<boolean, boolean, "volatile-defined">;
    eastmoneyBaseUrl: z<string, string, "defined">;
    f10BaseUrl: z<string, string, "defined">;
    quoteBaseUrl: z<string, string, "defined">;
    searchBaseUrl: z<string, string, "defined">;
    quoteFallbackBaseUrl: z<string, string, "defined">;
    requestIntervalMs: z<number, number, "defined">;
    timeoutMs: z<number, number, "defined">;
    retries: z<number, number, "defined">;
    cacheTtlHours: z<number, number, "defined">;
    riskFreeRate: z<number, number, "defined">;
    offline: z<boolean, boolean, "volatile-defined">;
    reportRoot: z<string, string, "defined">;
    styleQuotes: z<boolean, boolean, "volatile-defined">;
}>>, Schemastery.ObjectT<NoInfer<{
    enabled: z<boolean, boolean, "defined">;
    promptSection: z<boolean, boolean, "volatile-defined">;
    eastmoneyBaseUrl: z<string, string, "defined">;
    f10BaseUrl: z<string, string, "defined">;
    quoteBaseUrl: z<string, string, "defined">;
    searchBaseUrl: z<string, string, "defined">;
    quoteFallbackBaseUrl: z<string, string, "defined">;
    requestIntervalMs: z<number, number, "defined">;
    timeoutMs: z<number, number, "defined">;
    retries: z<number, number, "defined">;
    cacheTtlHours: z<number, number, "defined">;
    riskFreeRate: z<number, number, "defined">;
    offline: z<boolean, boolean, "volatile-defined">;
    reportRoot: z<string, string, "defined">;
    styleQuotes: z<boolean, boolean, "volatile-defined">;
}>>, "plain">;
/**
 * Validate raw values and fill explicit defaults. Invalid bounds throw here —
 * misconfiguration fails loud at mount even without the Schemastery loader.
 * @param config - raw (possibly partial) plugin config.
 * @returns the fully resolved config.
 */
export declare function resolveConfig(config?: Config): ResolvedConfig;
export {};
//# sourceMappingURL=config.d.ts.map
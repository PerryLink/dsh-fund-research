/**
 * Snapshot acquisition: fetch → extract → compute → store, and the offline /
 * cache-TTL read paths. A snapshot is the canonical {@link FundSnapshot} —
 * raw sections plus deterministic computations plus per-source provenance —
 * sealed to the storage domain so offline runs and reproductions never touch
 * the network. Offline reads fall back to the newest on-disk `snapshot.json`
 * under the report root when the domain holds none.
 * @module dsh-fund-research/sources/snapshot
 */
import type { Domain } from '@deepseek-ai/dsh-storage-domain';
import type { ResolvedConfig } from '../config.js';
import type { ComputationParameters, FundSnapshot } from '../model.js';
import { fundResearchDomainSpec, type SnapshotRecord } from '../store.js';
import { round4 } from '../metrics/performance.js';
import { PoliteFetcher } from './eastmoney.js';
import { type SourcesDiscovery } from '../discovery.js';
/** Dependencies one acquisition needs; assembled by the plugin entry. */
export interface SnapshotStore {
    /** The opened storage domain handle (`null` when persistence is unavailable). */
    domain: Domain<typeof fundResearchDomainSpec> | null;
    /** The resolved plugin config. */
    config: ResolvedConfig;
    /** The shared polite fetcher. */
    fetcher: PoliteFetcher;
}
/** Error raised when an offline acquisition finds no stored snapshot. */
export declare class OfflineGapError extends Error {
    constructor(code: string, asOfDate?: string);
}
/**
 * Compute the deterministic metrics over one collected raw snapshot.
 * @param raw - the collected raw sections.
 * @param riskFreeRate - annual risk-free rate (fraction).
 * @returns the computed metrics block.
 */
export declare function computeMetrics(raw: FundSnapshot['raw'], riskFreeRate: number): FundSnapshot['computed'];
/** The computation-parameter block stamped into every snapshot. */
export declare function computationParameters(riskFreeRate: number): ComputationParameters;
/**
 * Read the newest on-disk snapshot for one fund under the report root.
 * Version directories sort lexicographically (YYYYMMDD-HHmmss), so the last
 * one holding a snapshot.json wins. Never throws on a missing root.
 * @param reportRoot - the resolved absolute report root.
 * @param code - the fund code.
 * @param asOf - when set, only snapshots carrying this exact cutoff are returned.
 * @param riskFreeRate - when set, only snapshots computed with this exact risk-free rate are returned.
 * @returns the parsed snapshot, or `null` when none is on disk.
 */
export declare function readDiskSnapshot(reportRoot: string, code: string, asOf?: string, riskFreeRate?: number): Promise<FundSnapshot | null>;
/** Read the stored domain snapshot for one fund (`null` when absent). */
export declare function readDomainSnapshot(store: SnapshotStore, code: string): SnapshotRecord | null;
/**
 * Persist one snapshot to the storage domain. Persistence failure is logged by
 * the caller's context, never silently dropped from the return value — the
 * snapshot itself is always returned either way.
 * @param store - the acquisition dependencies.
 * @param snapshot - the snapshot to store.
 */
export declare function storeSnapshot(store: SnapshotStore, snapshot: FundSnapshot): Promise<void>;
/** Options controlling one acquisition. */
export interface AcquireOptions {
    /** Per-call offline override; falls back to the configured value. */
    offline?: boolean;
    /** Workspace-absolute report root for the on-disk offline fallback. */
    reportRootAbs?: string;
    /** Caller cancellation. */
    signal?: AbortSignal;
    /** asOf cutoff date (ISO YYYY-MM-DD); NAV points strictly after it are excluded (other sources stay as collected). */
    asOfDate?: string;
}
/** One acquisition's result: the snapshot, its liveness, and the discovery record. */
export interface AcquireResult {
    snapshot: FundSnapshot;
    live: boolean;
    discovery: SourcesDiscovery;
}
/**
 * Validate an asOf cutoff date and reject future dates loudly. Returns the
 * normalized YYYY-MM-DD date, or `undefined` for an empty/unset cutoff.
 * @param input - the raw asOfDate argument (ISO 8601 date, or empty).
 * @param now - the reference clock for the future-date check (tests inject it).
 * @returns the normalized date, or `undefined` for no cutoff.
 */
export declare function parseAsOfDate(input: string | undefined, now?: number): string | undefined;
/**
 * Truncate the NAV series to points on or before the asOf cutoff. Only the NAV
 * series is cut: holdings, scale, asset allocation, published returns, and
 * manager blocks remain collection-day snapshots, and the report's asOf line
 * plus risk declaration say so explicitly.
 * @param raw - the collected raw sections.
 * @param asOfDate - normalized YYYY-MM-DD cutoff.
 * @returns the raw sections with the NAV series truncated.
 */
export declare function applyAsOfCutoff(raw: FundSnapshot['raw'], asOfDate: string): FundSnapshot['raw'];
/**
 * Acquire the snapshot for one fund. Offline mode reads the storage domain
 * first, then the newest on-disk version snapshot, and fails loud when both
 * are empty. Online mode reuses a domain snapshot inside the TTL window and
 * otherwise collects every source, computes the metrics, and stores the
 * result.
 * @param store - the acquisition dependencies.
 * @param code - six-digit fund code.
 * @param options - offline override, disk fallback root, cancellation, asOf cutoff.
 * @returns the snapshot, whether it came from a live fetch, and the discovery record.
 */
export declare function acquireSnapshot(store: SnapshotStore, code: string, options?: AcquireOptions): Promise<AcquireResult>;
/** Round one number for stable report output (re-exported for the tools). */
export { round4 };
//# sourceMappingURL=snapshot.d.ts.map
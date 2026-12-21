/**
 * Long-term tracking ledger: a deterministic JSONL append (`<reportRoot>/.tracking.jsonl`)
 * recording one line per successful seal (code / asOf / snapshot+quotes+report
 * hashes / version / record time) plus a compact comparison-facts block for the
 * deterministic 与上次对比 section. Comparison is pure over two facts blocks;
 * missing evidence renders a gap declaration, never an invented diff.
 * @module dsh-fund-research/tracking
 */
import type { FundSnapshot } from './model.js';
import type { SealResult } from './report.js';
/** The frozen tracking-line schema marker. */
export declare const TRACKING_LINE_SCHEMA: "dsh-fund-research/tracking@v1";
/** Compact, deterministic comparison facts derived from one snapshot. */
export interface TrackingComparisonFacts {
    /** asOf cutoff applied (`null` = none). */
    asOf: string | null;
    latestNav: number;
    latestNavDate: string;
    navFirstDate: string;
    navLastDate: string;
    navPoints: number;
    latestScaleYi: number | null;
    latestScaleDate: string | null;
    topHoldings: Array<{
        code: string;
        name: string;
        navPct: number;
    }>;
    topHoldingAsOf: string | null;
}
/** One appended tracking line. */
export interface TrackingRecord {
    schema: typeof TRACKING_LINE_SCHEMA;
    code: string;
    snapshotSha256: string;
    quotesSha256: string;
    reportSha256: string;
    version: string;
    sealedAt: number;
    recordedAt: number;
    comparison: TrackingComparisonFacts;
}
/** Derive the comparison facts for one snapshot (pure). */
export declare function comparisonFactsOf(snapshot: FundSnapshot): TrackingComparisonFacts;
/** Build the tracking line for one sealed report. */
export declare function buildTrackingRecord(snapshot: FundSnapshot, seal: SealResult, recordedAt: number): TrackingRecord;
/** The tracking ledger path under the report root. */
export declare function trackingPath(reportRootAbs: string): string;
/** Append one tracking line (deterministic field order; best-effort). */
export declare function appendTrackingRecord(reportRootAbs: string, record: TrackingRecord): Promise<void>;
/** Read every valid tracking line in append order; corrupt lines are skipped. */
export declare function readTracking(reportRootAbs: string): Promise<TrackingRecord[]>;
/**
 * Render the deterministic 与上次对比 section. A missing previous record is a
 * declared gap, never an invented comparison.
 * @param previous - the previous run's comparison facts, or `null` (no record).
 * @param current - the current run's comparison facts.
 * @param code - fund code (for the gap label).
 * @returns the section markdown.
 */
export declare function renderComparisonSection(previous: TrackingComparisonFacts | null, current: TrackingComparisonFacts, code: string): string;
//# sourceMappingURL=tracking.d.ts.map
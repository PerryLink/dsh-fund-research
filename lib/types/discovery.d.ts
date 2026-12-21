/**
 * Deterministic data-source discovery record: one acquisition's endpoint
 * roster, the primary/fallback resolution per source, per-source coverage and
 * declared gaps, the degradation reason, and per-source quality signals
 * (requested / succeeded / fieldsPresent / parseWarnings / degraded) — fully
 * code-generated, no model participation. The record is sealed as
 * `sources-discovery.json` beside the snapshot and folded into the report
 * appendix as the 数据源与缺口声明 section.
 * @module dsh-fund-research/discovery
 */
import type { FundSnapshot } from './model.js';
/** The frozen discovery-record schema marker. */
export declare const SOURCES_DISCOVERY_SCHEMA: "dsh-fund-research/sources-discovery@v1";
/** Deterministic per-source quality signals, derived from collection facts. */
export interface SourceQuality {
    /** Units requested (1 for a single document; the holdings count for quotes). */
    requested: number;
    /** Units that succeeded. */
    succeeded: number;
    /** Number of distinct data fields present in the extracted result. */
    fieldsPresent: number;
    /** Deterministic parse/soft-degradation warnings (never model output). */
    parseWarnings: string[];
    /** Hard failure or partial coverage — downstream may downweight, never hard-filter. */
    degraded: boolean;
}
/** One non-quote endpoint entry (single primary endpoint, no fallback). */
export interface SourceEndpointRecord {
    /** Logical source name. */
    source: 'pingzhongdata' | 'holdings' | 'managerHistory';
    role: 'primary';
    /** The exact endpoint URL fetched. */
    url: string;
    ok: boolean;
    /** SHA-256 of the response text (`''` on failure). */
    sha256: string;
    /** Failure detail when `ok` is false. */
    error: string | null;
    /** Quality signals for this source. */
    quality: SourceQuality;
}
/** Quote-layer resolution facts supplied by the collector or derived on reuse. */
export interface QuoteDiscoveryFacts {
    primaryUrl: string;
    fallbackUrl: string | null;
    fallbackUsed: boolean;
    requested: number;
    succeeded: number;
}
/** The canonical discovery record sealed beside every snapshot. */
export interface SourcesDiscovery {
    schema: typeof SOURCES_DISCOVERY_SCHEMA;
    code: string;
    name: string;
    /** Epoch milliseconds the record was generated. */
    generatedAt: number;
    /** asOf cutoff date applied; `null` = no cutoff. */
    asOf: string | null;
    /** Whether this record documents a live collection or a snapshot reuse. */
    live: boolean;
    /** Non-quote endpoints, one entry per source. */
    endpoints: SourceEndpointRecord[];
    /** The per-stock valuation (行情) layer resolution. */
    quotes: {
        primaryUrl: string;
        fallbackUrl: string | null;
        /** Which host actually served the quote layer. */
        used: 'primary' | 'fallback' | 'disabled' | 'none';
        requested: number;
        succeeded: number;
        ok: boolean;
        error: string | null;
        quality: SourceQuality;
    };
    /** Declared data-gap labels for this acquisition. */
    gaps: string[];
}
/**
 * Build the deterministic discovery record for one acquisition. Every field
 * derives from the sealed snapshot's provenance plus the collector's quote
 * facts — never from model output.
 * @param snapshot - the acquired (or reused) snapshot.
 * @param facts - quote-layer resolution facts (collector on live; config-derived on reuse).
 * @param generatedAt - epoch milliseconds of record generation.
 * @param live - whether this records a live collection.
 * @returns the discovery record.
 */
export declare function buildSourcesDiscovery(snapshot: FundSnapshot, facts: QuoteDiscoveryFacts, generatedAt: number, live: boolean): SourcesDiscovery;
/** One flattened quality entry (source name + its signals) for tool values. */
export interface SourceQualityEntry extends SourceQuality {
    source: string;
}
/** Flatten a discovery record into per-source quality entries for tool values. */
export declare function sourceQualityOf(discovery: SourcesDiscovery): SourceQualityEntry[];
/** Render the discovery record as the appendix 数据源与缺口声明 markdown section. */
export declare function renderSourcesDiscoverySection(discovery: SourcesDiscovery): string;
//# sourceMappingURL=discovery.d.ts.map
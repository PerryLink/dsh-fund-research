/**
 * Typed Cordis observability events for `dsh-fund-research`. They describe
 * facts the tool results and sealed artifacts already carry; they are never
 * appended to the Session log. Other plugins can subscribe to them for live
 * integrations without depending on this plugin's implementation.
 *
 * Durable audit stays in the tool result, the sealed snapshot/report and their
 * manifests. Session event types are deliberately not extended: an out-of-repo
 * Session event would either be rejected by readers or require a DSH-owned
 * ignorable envelope, and DSH reserves those records for its own packages.
 * @module dsh-fund-research/events
 */
import type { Context } from '@deepseek-ai/cordis';
/** The snapshot audit event type. */
export declare const SNAPSHOT_EVENT: "fund-research/snapshot";
/** The report audit event type. */
export declare const REPORT_EVENT: "fund-research/report";
/** Snapshot acquisition payload. */
export interface SnapshotAuditData {
    code: string;
    name: string;
    fetchedAt: number;
    live: boolean;
    sourceHashes: Record<string, string>;
    gaps: string[];
}
/** Report sealing payload. */
export interface ReportAuditData {
    code: string;
    name: string;
    version: string;
    reportPath: string;
    manifestSha256: string;
    reportSha256: string;
    verifyEngine: string;
    gaps: string[];
}
declare module '@deepseek-ai/cordis' {
    interface Events {
        /**
         * One fund snapshot acquisition completed. Emitted after the snapshot is
         * sealed; listener failures are contained and never change the tool result.
         * @param data - snapshot provenance and declared gaps.
         */
        'fund-research/snapshot'(data: SnapshotAuditData): void;
        /**
         * One fund research report completed. Emitted after the report and manifest
         * are sealed; listener failures are contained and never change the tool
         * result.
         * @param data - report identity, hashes, verifier and declared gaps.
         */
        'fund-research/report'(data: ReportAuditData): void;
    }
}
/** Either audit event name. */
export type FundResearchAuditEvent = typeof SNAPSHOT_EVENT | typeof REPORT_EVENT;
/**
 * Emit one typed observability event. A listener failure is logged and
 * contained: the tool result and sealed artifacts remain authoritative.
 * @param ctx - plugin context.
 * @param type - the audit event name.
 * @param data - the event payload.
 */
export declare function emitAuditEvent(ctx: Context, type: FundResearchAuditEvent, data: SnapshotAuditData | ReportAuditData): void;
//# sourceMappingURL=events.d.ts.map
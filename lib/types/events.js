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
/** The snapshot audit event type. */
export const SNAPSHOT_EVENT = 'fund-research/snapshot';
/** The report audit event type. */
export const REPORT_EVENT = 'fund-research/report';
/**
 * Emit one typed observability event. A listener failure is logged and
 * contained: the tool result and sealed artifacts remain authoritative.
 * @param ctx - plugin context.
 * @param type - the audit event name.
 * @param data - the event payload.
 */
export function emitAuditEvent(ctx, type, data) {
    try {
        if (type === SNAPSHOT_EVENT)
            ctx.emit(SNAPSHOT_EVENT, data);
        else
            ctx.emit(REPORT_EVENT, data);
    }
    catch (error) {
        try {
            const message = error instanceof Error ? error.message : String(error);
            ctx.logger('dsh-fund-research').warn(`audit listener failed: ${message}`);
        }
        catch {
            // Logging must never turn a successful tool call into a failure.
        }
    }
}
//# sourceMappingURL=events.js.map
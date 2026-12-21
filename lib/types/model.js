/**
 * Owned JSON data model for `dsh-fund-research`: the extracted source snapshot
 * (raw sections), the deterministic computed metrics, and the report/seal
 * records. Everything here is plain lossless-JSON data — a `FundSnapshot` is
 * exactly what gets sealed as `snapshot.json` in a version directory and what
 * the citation checker reads back. No Cordis/Session reference crosses the
 * tool or the session-log boundary.
 * @module dsh-fund-research/model
 */
/** Schema marker stamped on every sealed snapshot. */
export const SNAPSHOT_SCHEMA = 'dsh-fund-research/snapshot@v1';
//# sourceMappingURL=model.js.map
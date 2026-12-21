/**
 * Durable run-state for the `fund-report` pipeline: a `<reportRoot>/.run-state.json`
 * map recording, per fund code, the input fingerprint, the version directory,
 * and which pipeline stages have completed (with timestamps). `resume: true`
 * continues from the first incomplete stage, reusing the sealed artifacts of
 * completed stages; a fingerprint mismatch rejects the resume loudly so a
 * changed input never silently reuses a stale report.
 * @module dsh-fund-research/run-state
 */
/** The frozen run-state schema marker. */
export declare const RUN_STATE_SCHEMA: "dsh-fund-research/run-state@v1";
/** The two pipeline stages in seal order. */
export declare const PIPELINE_STAGES: readonly ["snapshot", "report"];
/** One pipeline stage. */
export type PipelineStage = typeof PIPELINE_STAGES[number];
/** Progress of one stage. */
export interface StageRecord {
    status: 'pending' | 'done';
    /** Epoch milliseconds the stage completed (`null` while pending). */
    at: number | null;
}
/** Report-stage facts persisted so an idempotent resume needs no re-verification. */
export interface ReportStageFacts {
    engine: string;
    verdicts: {
        verified: number;
        mismatch: number;
        notFound: number;
        unverifiable: number;
    };
    reportSha256: string;
    manifestSha256: string;
    snapshotSha256: string;
}
/** One fund's recorded run state. */
export interface RunState {
    schema: typeof RUN_STATE_SCHEMA;
    code: string;
    /** SHA-256 of the canonical input fingerprint. */
    fingerprint: string;
    /** Version directory name (YYYYMMDD-HHmmss) reused across resume attempts. */
    version: string;
    startedAt: number;
    updatedAt: number;
    stages: Record<PipelineStage, StageRecord>;
    /** Present once the report stage completes; powers idempotent resume. */
    report?: ReportStageFacts | undefined;
    /** Review-stage disposition recorded after sealing (e.g. `queued(...)` / `skipped(jobs unavailable)`). */
    review?: string | undefined;
}
/** The run-state file holds one entry per fund code. */
export type RunStateMap = Record<string, RunState>;
/** Inputs whose change invalidates a recorded run (a resume then fails loud). */
export interface RunFingerprintInput {
    code: string;
    sections: readonly string[] | undefined;
    asOfDate: string | null;
    offline: boolean;
    riskFreeRate: number;
    styleQuotes: boolean;
    includeComparison: boolean;
    includeWalkForward: boolean;
}
/**
 * Compute the SHA-256 input fingerprint for one run. Key order is fixed by the
 * object literal, so two equivalent runs always share a fingerprint.
 * @param input - the run inputs.
 * @returns hex fingerprint.
 */
export declare function runFingerprint(input: RunFingerprintInput): string;
/** The run-state file path under the report root. */
export declare function runStatePath(reportRootAbs: string): string;
/**
 * Read the run-state map. A missing or unreadable file yields an empty map
 * (nothing recorded yet); resume then runs fresh and overwrites the file.
 * @param reportRootAbs - absolute report root.
 * @returns the per-code map.
 */
export declare function readRunStateMap(reportRootAbs: string): Promise<RunStateMap>;
/** Create a fresh pending state for one code. */
export declare function newRunState(code: string, fingerprint: string, version: string, now: number): RunState;
/** Mark one stage done and persist the updated map (best-effort write). */
export declare function markStageDone(reportRootAbs: string, state: RunState, stage: PipelineStage, now: number, report?: ReportStageFacts): Promise<void>;
/** Write the full run-state map atomically (best-effort; never fails the pipeline). */
export declare function writeRunStateMap(reportRootAbs: string, map: RunStateMap): Promise<void>;
/** Error raised when a resume targets a recorded run with a different input. */
export declare class ResumeFingerprintMismatchError extends Error {
    constructor(code: string);
}
//# sourceMappingURL=run-state.d.ts.map